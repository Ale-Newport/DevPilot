import WebSocket from "ws";
import { homedir } from "node:os";
import { realpathSync, statfsSync } from "node:fs";
import {
  action,
  endpoint,
  job,
  redact,
  hash,
  type Action,
  type Job,
  type Run,
} from "./contracts.ts";
import { probe, catalog, cmd, execute } from "./workspace.ts";
import { claudeStatus, codexStatus, cli } from "./providers.ts";
if (process.getuid?.() === 0) throw Error("Use an unprivileged user");
const root = realpathSync(process.env.DP_ROOT || homedir() + "/Projects");
const url =
  endpoint(process.env.DP_URL || "http://127.0.0.1:8741").replace(
    /^http/,
    "ws",
  ) + "/v1/agent";
const token = process.env.DP_KEY;
if (!token || token.length < 40) throw Error("Set DP_KEY");
let backoff = 1000,
  busy = false;
function connect() {
  const ws = new WebSocket(url, {
    headers: { Authorization: "Bearer " + token },
    handshakeTimeout: 15000,
  });
  const send = (m: unknown) => {
    if (ws.readyState === 1) ws.send(JSON.stringify(m));
  };
  let reporting = false,
    prepared = "",
    lease = "",
    refresh: NodeJS.Timeout | undefined,
    active: AbortController | undefined,
    run: Run | undefined;
  const asks = new Map<string, (a: Action) => void>();
  const report = async () => {
    if (reporting) return;
    reporting = true;
    try {
      const [projects, codex, claude, versions] = await Promise.all([
        catalog(root),
        codexStatus().catch(() => null),
        claudeStatus(),
        Promise.all(
          ["git", "gh", "codex", cli, "xcodebuild"].map((b) =>
            cmd(root, b, b === "xcodebuild" ? "-version" : "--version")
              .then((v) => v.split("\n")[0])
              .catch(() => ""),
          ),
        ),
      ]);
      send({ type: "report", info: { projects, codex, claude, versions } });
    } catch {
      console.warn("Inventory unavailable");
    } finally {
      reporting = false;
    }
  };
  ws.on("open", () => {
    backoff = 1000;
    void report();
    refresh = setInterval(report, 300000);
  });
  ws.on("error", () => ws.terminate());
  ws.on("close", () => {
    clearInterval(refresh);
    active?.abort();
    setTimeout(connect, backoff);
    backoff = Math.min(60000, backoff * 2);
  });
  async function start(j: Job, key: string) {
    if (busy || prepared !== key + hash(j.id) || ws.readyState !== 1)
      throw Error("Stale");
    prepared = "";
    lease = key;
    busy = true;
    const controller = new AbortController();
    active = controller;
    const signal = controller.signal;
    const timer = setTimeout(
      () => controller.abort(),
      Math.min(7200, Number(process.env.DP_TIMEOUT || 1800)) * 1000,
    );
    const base = { lease, id: j.id };
    let buffer = "",
      kind = "",
      size = 0;
    const flush = () => {
      if (buffer) send({ ...base, type: "event", kind, body: redact(buffer) });
      buffer = "";
    };
    const tick = setInterval(flush, 150);
    const emit = (k: string, s: string, id?: string) => {
      if (!s) return;
      if ((size += s.length) > 4000000) {
        controller.abort();
        return;
      }
      if (kind !== k || buffer.length > 16000) flush();
      kind = k;
      if (k === "text" || k === "log") buffer += s;
      else {
        flush();
        send({
          ...base,
          type: "event",
          kind: k,
          body: redact(s).slice(0, 128000),
          key: id,
        });
      }
    };
    run = {
      signal,
      emit,
      ask: async (body) => {
        signal.throwIfAborted();
        if (body.length > 20000 || redact(body) !== body)
          throw Error("Cannot safely display approval");
        const id = crypto.randomUUID();
        emit("approval", body, id);
        return new Promise<Action>((resolve, reject) => {
          asks.set(id, (a) => {
            asks.delete(id);
            emit(
              "answered",
              a.allow ? "Approved" : a.text ? "Answered" : "Denied",
              id,
            );
            resolve(a);
          });
          signal.addEventListener(
            "abort",
            () => {
              asks.delete(id);
              reject(Error("Interrupted"));
            },
            { once: true },
          );
        });
      },
    };
    let status = "completed";
    try {
      await execute(root, j, run);
      signal.throwIfAborted();
    } catch (e) {
      status = signal.aborted ? "cancelled" : "failed";
      emit("error", String(e).slice(0, 3000));
    } finally {
      flush();
      clearInterval(tick);
      clearTimeout(timer);
      busy = false;
      asks.clear();
      run = undefined;
      active = undefined;
      send({ ...base, type: "end", status });
      if (
        [
          "create",
          "clone",
          "push",
          "pull",
          "commit",
          "prompt",
          "branch",
          "switch",
        ].includes(j.op)
      )
        void report();
    }
  }
  ws.on("message", async (raw) => {
    try {
      const m = JSON.parse(raw.toString());
      if (m.type === "refresh") return void report();
      if (m.type === "control" && lease === m.lease) {
        const a = action.parse({
          id: m.id,
          command: m.command,
          question: m.question,
          text: m.text,
          allow: m.allow,
        });
        if (a.command === "cancel") active?.abort();
        if (a.command === "answer") asks.get(a.question || "")?.(a);
        if (a.command === "steer")
          await run
            ?.steer?.(a.text)
            .catch(() => run?.emit("error", "Steering unavailable"));
        return;
      }
      const j = job.parse(m.job);
      if (m.type === "probe") {
        try {
          if (busy) throw Error("Busy");
          const fs = statfsSync(root);
          if (
            fs.bavail * fs.bsize <
            Number(process.env.DP_RESERVE_MB || 500) * 1048576
          )
            throw Error("Disk reserve");
          await probe(root, j);
          prepared = m.lease + hash(j.id);
          send({ type: "ready", id: j.id, lease: m.lease, ok: true });
        } catch (e) {
          send({
            type: "ready",
            id: j.id,
            lease: m.lease,
            ok: false,
            reason: redact(String(e)).slice(0, 180),
          });
        }
      } else if (m.type === "start") await start(j, m.lease);
    } catch {
      ws.terminate();
    }
  });
}
connect();
