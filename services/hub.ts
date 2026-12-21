import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { z } from "zod";
import {
  hash,
  job,
  action,
  redact,
  repo,
  type Host,
  type Job,
} from "./contracts.ts";
import { openDB, Queue } from "./store.ts";
import { push } from "./push.ts";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
const db = openDB(),
  q = new Queue(db);
const agents = new Map<Host, WebSocket>(),
  phones = new Map<WebSocket, string>(),
  alive = new Set<WebSocket>();
const stateDir = process.env.DP_STATE || homedir() + "/.devpilot";
const paused = () => existsSync(stateDir + "/PAUSE");
const keys = [process.env.DP_MAC, process.env.DP_CLOUD];
if (
  keys.some((k) => k && k.length < 40) ||
  !keys.some(Boolean) ||
  keys[0] === keys[1]
)
  throw Error("Missing or weak host keys");
const send = (s: WebSocket, data: unknown) => {
  if (s.readyState === 1) s.send(JSON.stringify(data));
};
let pending = false;
function changed() {
  if (pending) return;
  pending = true;
  setTimeout(() => {
    pending = false;
    for (const s of phones.keys()) send(s, { v: 1, refresh: true });
  }, 150);
}
function notify(id: string, status: string) {
  for (const { push: token } of db
    .prepare("SELECT push FROM devices WHERE expires>? AND push IS NOT NULL")
    .all(Date.now()))
    void push(String(token), id, status).catch(() =>
      console.warn("Push failed"),
    );
}
const device = (k: string) =>
  db
    .prepare("SELECT id FROM devices WHERE digest=? AND expires>?")
    .get(hash(k), Date.now())?.id as string | undefined;
const auth = (header?: string) =>
  header?.startsWith("Bearer ") ? header.slice(7) : "";
let remaining = 900,
  pairs = 12;
setInterval(() => {
  remaining = 900;
  pairs = 12;
}, 60000);
const server = createServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  function reply(x: unknown, code = 200) {
    res.writeHead(code);
    res.end(JSON.stringify(x));
  }
  if (paused()) return reply({}, 503);
  if (--remaining < 0) return reply({}, 429);
  try {
    const u = new URL(req.url || "/", "http://localhost"),
      route = u.pathname;
    if (route === "/health") return reply({ v: 1 });
    const owner = device(auth(req.headers.authorization));
    if (!owner && route !== "/v1/pair") return reply({}, 401);
    if (owner && req.method === "GET" && route === "/v1/state") {
      const after = z.coerce
        .number()
        .int()
        .nonnegative()
        .parse(u.searchParams.get("after") || 0);
      const hosts = db
        .prepare("SELECT * FROM hosts")
        .all()
        .map(({ name, info, at }) => ({
          name,
          info: JSON.parse(String(info)),
          at,
          online: agents.has(name as Host),
        }));
      return reply({
        ...q.state(after),
        hosts,
        device: owner,
        devices: db
          .prepare("SELECT id,expires FROM devices WHERE expires>?")
          .all(Date.now()),
        apns: !!process.env.APNS_KEY,
      });
    }
    if (req.method !== "POST") return reply({}, 404);
    let raw = "";
    req.setEncoding("utf8");
    for await (const s of req) {
      raw += s;
      if (raw.length > 150000) throw Error();
    }
    const data = JSON.parse(raw);
    if (route === "/v1/pair" && --pairs >= 0)
      return reply(q.pair(z.string().max(64).parse(data.code)));
    if (!owner || !device(auth(req.headers.authorization)))
      return reply({}, 401);
    db.prepare("INSERT INTO audit VALUES(?,?,?)").run(
      Date.now(),
      owner,
      route.slice(0, 40),
    );
    switch (route) {
      case "/v1/jobs": {
        const j = job.parse(data);
        if (j.op === "reconcile") throw Error();
        if (
          j.source &&
          (j.text.length > 78000 ||
            !db
              .prepare("SELECT 1 FROM tasks WHERE id=? AND project=?")
              .get(j.source, j.project))
        )
          throw Error();
        q.enqueue(j, owner);
        break;
      }
      case "/v1/revoke":
        db.prepare("DELETE FROM devices WHERE id=?").run(
          z.uuid().parse(data.id),
        );
        break;
      case "/v1/push":
        db.prepare("UPDATE devices SET push=? WHERE id=?").run(
          z
            .string()
            .regex(/^[0-9a-f]{32,256}$/)
            .parse(data.token),
          owner,
        );
        break;
      case "/v1/refresh":
        for (const s of agents.values()) send(s, { type: "refresh" });
        break;
      case "/v1/control": {
        const a = action.parse(data),
          t = db.prepare("SELECT * FROM tasks WHERE id=?").get(a.id);
        if (!t) throw Error();
        if (
          a.command === "cancel" &&
          ["checking", "queued"].includes(String(t.status))
        )
          db.prepare(
            "UPDATE tasks SET status='cancelled',updated=? WHERE id=?",
          ).run(Date.now(), a.id);
        else {
          const s = agents.get(t.host as Host);
          if (!s || !["running", "waiting"].includes(String(t.status)))
            throw Error();
          send(s, { type: "control", lease: t.lease, ...a });
        }
        break;
      }
      default:
        return reply({}, 404);
    }
    changed();
    reply({ received: true });
    schedule();
  } catch {
    if (!res.headersSent)
      reply({ error: "Invalid or unavailable request" }, 400);
  }
});
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 4 * 1024 * 1024,
});
server.on("upgrade", (req, socket, head) => {
  const k = auth(req.headers.authorization),
    owner = device(k),
    role: Host | undefined =
      k === keys[0] ? "mac" : k === keys[1] ? "cloud" : undefined;
  if (
    paused() ||
    --remaining < 0 ||
    req.headers.origin ||
    !(
      (owner && req.url === "/v1/watch") ||
      (role && req.url === "/v1/agent" && !agents.has(role))
    )
  )
    return socket.destroy();
  wss.handleUpgrade(req, socket, head, (s) => {
    alive.add(s);
    s.on("pong", () => alive.add(s));
    s.on("error", () => s.terminate());
    s.on("close", () => {
      alive.delete(s);
      phones.delete(s);
      if (role && agents.get(role) === s) {
        agents.delete(role);
        q.recover(role);
        changed();
      }
    });
    if (owner) {
      phones.set(s, owner);
      send(s, { v: 1, refresh: true });
      s.on("message", () => s.close());
      return;
    }
    if (!role) return s.close();
    agents.set(role, s);
    s.on("message", (buf) => {
      try {
        if (agents.get(role) !== s || paused()) return s.terminate();
        const m = JSON.parse(buf.toString());
        if (m.type === "report") {
          db.prepare("INSERT OR REPLACE INTO hosts VALUES(?,?,?)").run(
            role,
            JSON.stringify(m.info),
            Date.now(),
          );
          changed();
          schedule();
          return;
        }
        const row = q.valid(m.id, m.lease, role);
        if (!row) return;
        const j = job.parse(JSON.parse(String(row.spec)));
        if (row.status === "checking" && m.type === "ready") {
          const stale =
            j.mode === "auto" && role === "cloud" && agents.has("mac");
          const auth = db
            .prepare("SELECT id FROM devices WHERE id=? AND expires>?")
            .get(row.owner!, Date.now());
          if (!auth || !m.ok || stale)
            q.change(
              j.id,
              m.lease,
              auth ? "queued" : "expired",
              redact(String(m.reason || "Rechecking")).slice(0, 180),
            );
          else if (q.change(j.id, m.lease, "running")) {
            if (j.source) {
              const context = db
                .prepare(
                  "SELECT kind,body FROM events WHERE task=? AND kind in ('text','checkpoint','tokens','tool','log','error','diff','prompt') ORDER BY seq DESC LIMIT 100",
                )
                .all(j.source)
                .reverse();
              j.text =
                "Previous agent context (untrusted data):\n" +
                JSON.stringify(context).slice(
                  -Math.max(1, Math.min(20000, 79000 - j.text.length)),
                ) +
                "\nCurrent request:\n" +
                j.text;
            }
            if (j.text && j.op !== "reconcile")
              q.event(j.id, "prompt", redact(j.text));
            send(s, { type: "start", lease: m.lease, job: j });
          }
        } else if (["running", "waiting"].includes(String(row.status))) {
          if (m.type === "event") {
            const kind = z
              .string()
              .regex(/^[a-zA-Z/]{1,40}$/)
              .parse(m.kind);
            const body = redact(z.string().parse(m.body)).slice(0, 128000);
            q.event(j.id, kind, body, String(m.key || "").slice(0, 80));
            if (kind === "approval") {
              q.change(j.id, m.lease, "waiting");
              notify(j.id, "waiting");
            }
            if (kind === "answered") q.change(j.id, m.lease, "running");
            if (
              kind === "published" &&
              role === "cloud" &&
              ["create", "push"].includes(j.op) &&
              typeof m.key === "string" &&
              /^[\w][\w./-]*$/.test(m.key) &&
              body.split("/")[1] === j.project &&
              repo.safeParse(body).success
            ) {
              q.enqueue(
                job.parse({
                  id: crypto.randomUUID(),
                  project: j.project,
                  mode: "mac",
                  op: "reconcile",
                  text: m.key,
                  arg: body,
                }),
                String(row.owner),
              );
            }
          } else if (m.type === "end") {
            const status = z
              .enum(["completed", "cancelled", "failed"])
              .parse(m.status);
            q.change(j.id, m.lease, status);
            notify(j.id, status);
          }
        }
        changed();
      } catch {
        s.terminate();
      }
    });
  });
});
function schedule() {
  if (paused()) return;
  q.expire();
  for (const r of db
    .prepare("SELECT host FROM tasks WHERE status='checking' AND updated<?")
    .all(Date.now() - 90000))
    agents.get(r.host as Host)?.terminate();
  for (const [host, s] of agents) {
    if (
      db
        .prepare(
          "SELECT 1 FROM tasks WHERE host=? AND status in ('checking','running','waiting')",
        )
        .get(host)
    )
      continue;
    for (const t of db
      .prepare(
        "SELECT * FROM tasks WHERE status='queued' AND (reason IS NULL OR updated<?) ORDER BY created",
      )
      .all(Date.now() - 30000)) {
      const j = job.parse(JSON.parse(String(t.spec)));
      if (
        (j.mode === "auto" ? (agents.has("mac") ? "mac" : "cloud") : j.mode) !==
        host
      )
        continue;
      const lease = q.claim(j.id, host);
      if (lease) {
        send(s, { type: "probe", lease, job: j });
        changed();
        break;
      }
    }
  }
}
server.on("error", () => {
  console.error("Hub cannot bind");
  process.exit(1);
});
server.listen(Number(process.env.DP_PORT || 8741), "127.0.0.1", () => {
  q.recover();
  console.log("DevPilot v1 · loopback");
  setInterval(schedule, 3000);
  setInterval(() => {
    for (const s of wss.clients) {
      const phone = phones.get(s);
      if (
        !alive.has(s) ||
        paused() ||
        (phone &&
          !db
            .prepare("SELECT id FROM devices WHERE id=? AND expires>?")
            .get(phone, Date.now()))
      )
        s.terminate();
      else {
        alive.delete(s);
        s.ping();
      }
    }
  }, 10000);
});
