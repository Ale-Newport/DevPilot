import { spawn, execFile } from "node:child_process";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { existsSync, realpathSync } from "node:fs";
import {
  query,
  listSessions,
  getSessionMessages,
} from "@anthropic-ai/claude-agent-sdk";
import { claudeModelLedger } from "./ledger.ts";
import type { Job, Run } from "./contracts.ts";

export const cli = existsSync(
  "node_modules/@anthropic-ai/claude-agent-sdk-" +
    process.platform +
    "-" +
    process.arch +
    "/claude",
)
  ? realpathSync(
      "node_modules/@anthropic-ai/claude-agent-sdk-" +
        process.platform +
        "-" +
        process.arch +
        "/claude",
    )
  : "claude";
export const cleanEnv = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([k]) =>
      /^(PATH|LANG|LC_[A-Z_]+|HOME|USER|LOGNAME|TMPDIR|TERM|SHELL|XDG_CONFIG_HOME|SSH_AUTH_SOCK|DEVELOPER_DIR|CODEX_HOME|CLAUDE_CONFIG_DIR|GIT_CONFIG_GLOBAL|GIT_AUTHOR_NAME|GIT_AUTHOR_EMAIL|GIT_COMMITTER_NAME|GIT_COMMITTER_EMAIL)$/.test(
        k,
      ),
    ),
  );
export async function claudeStatus() {
  const a = await promisify(execFile)(cli, ["auth", "status", "--json"], {
    env: cleanEnv(),
    timeout: 10000,
  })
    .then((r) => JSON.parse(r.stdout))
    .catch(() => null);
  return {
    authenticated: !!a?.loggedIn,
    enabled:
      process.env.DP_CLAUDE === "personal" &&
      a?.loggedIn === true &&
      a.authMethod === "claude.ai",
    plan: a?.subscriptionType ?? null,
  };
}
export class RPC {
  child = spawn("codex", ["app-server", "--listen", "stdio://"], {
    env: cleanEnv(),
    stdio: ["pipe", "pipe", "ignore"],
  });
  seq = 0;
  waiting = new Map<
    number,
    { ok: (x: any) => void; fail: (e: Error) => void }
  >();
  notify = (_m: string, _p: any, _id?: number | string) => {};
  ended = () => {};
  constructor() {
    const fail = () => {
      for (const r of this.waiting.values())
        r.fail(Error("Codex disconnected"));
      this.waiting.clear();
      this.ended();
    };
    this.child.once("error", fail);
    this.child.once("exit", fail);
    this.child.stdin.on("error", fail);
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      try {
        const { id, method, params, error, result } = JSON.parse(line);
        if (method) return this.notify(method, params, id);
        const p = this.waiting.get(id);
        this.waiting.delete(id);
        if (error) p?.fail(Error(error.message));
        else p?.ok(result);
      } catch {
        this.close();
      }
    });
  }
  send(x: unknown) {
    if (this.child.stdin.writable)
      this.child.stdin.write(JSON.stringify(x) + "\n");
  }
  call(method: string, params: unknown = {}): Promise<any> {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(Error(method + " timeout"));
      }, 30000);
      this.waiting.set(id, {
        ok: (x) => {
          clearTimeout(timer);
          resolve(x);
        },
        fail: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.send({ method, params, id });
    });
  }
  async init() {
    await this.call("initialize", {
      clientInfo: { name: "devpilot", title: "DevPilot", version: "0.1.0" },
      capabilities: { experimentalApi: true },
    });
    this.send({ method: "initialized" });
  }
  close() {
    this.child.stdin.end();
    this.child.kill();
  }
}
export async function withCodex<T>(fn: (r: RPC) => Promise<T>) {
  const r = new RPC();
  try {
    await r.init();
    return await fn(r);
  } finally {
    r.close();
  }
}
export async function codexStatus() {
  return withCodex(async (r) => {
    const { account } = await r.call("account/read", { refreshToken: false });
    const models = await r
      .call("model/list", {})
      .then((x) => x.data.map((m: any) => m.model))
      .catch(() => []);
    const limits = account
      ? await r
          .call("account/rateLimits/read")
          .then((x) => x.rateLimits)
          .catch(() => null)
      : null;
    return {
      authenticated: !!account,
      enabled: account?.type === "chatgpt",
      plan: account?.planType,
      models,
      limits,
    };
  });
}
const input = (text: string) => [{ type: "text", text, text_elements: [] }];
async function codex(j: Job, cwd: string, run: Run) {
  const { emit, signal } = run;
  await withCodex(async (r) => {
    const read = async (id: string, includeTurns = false) => {
      const { thread } = await r.call("thread/read", {
        threadId: id,
        includeTurns,
      });
      if (realpathSync(thread.cwd) !== cwd) throw Error("Different workspace");
      return thread;
    };
    if (j.op === "sessions") {
      const { data } = await r.call("thread/list", {
        cwd,
        limit: 100,
        sourceKinds: ["cli", "appServer", "vscode", "exec"],
      });
      for (const t of data)
        if (t.cwd === cwd) emit("session", t.name || t.preview || t.id, t.id);
      return;
    }
    if (j.op === "history") {
      emit("external", j.native!);
      for (const t of (await read(j.native!, true)).turns)
        for (const i of t.items)
          emit(i.type, i.text || JSON.stringify(i.content ?? i));
      return;
    }
    const { account } = await r.call("account/read", { refreshToken: false });
    if (account?.type !== "chatgpt")
      throw Error("Run codex login with ChatGPT");
    const opts = {
      cwd,
      model: j.model,
      approvalPolicy:
        j.policy === "read"
          ? "never"
          : j.policy === "edit"
            ? "on-request"
            : "untrusted",
      sandbox: j.policy === "edit" ? "workspace-write" : "read-only",
      approvalsReviewer: "user",
    };
    if (j.native) await read(j.native);
    signal.throwIfAborted();
    const { thread } = await r.call(
      j.native ? (j.fork ? "thread/fork" : "thread/resume") : "thread/start",
      { ...opts, threadId: j.native },
    );
    const threadId = thread.id;
    emit("native", threadId);
    let turnId: string | undefined;
    const done = Promise.withResolvers<any>();
    const seen = new Set();
    r.ended = () => done.resolve({ status: "disconnected" });
    r.notify = (m, p, id) => {
      if (id != null) {
        if (p.threadId !== threadId)
          return r.send({
            id,
            error: { code: -32602, message: "Wrong thread" },
          });
        const ask = async () => {
          if (m === "item/permissions/requestApproval")
            return { permissions: {}, scope: "turn" };
          if (m === "item/tool/requestUserInput") {
            const answers: Record<string, unknown> = {};
            for (const q of p.questions) {
              const a = await run.ask(JSON.stringify(q));
              answers[q.id] = { answers: a.text ? [a.text] : [] };
            }
            return { answers };
          }
          if (
            [
              "item/commandExecution/requestApproval",
              "item/fileChange/requestApproval",
            ].includes(m)
          ) {
            const a = await run.ask(
              JSON.stringify({ method: m, ...p }, null, 2),
            );
            return { decision: a.allow === true ? "accept" : "decline" };
          }
          throw Error("Unsupported request");
        };
        void ask()
          .then((result) => r.send({ id, result }))
          .catch(() =>
            r.send({ id, error: { code: -32601, message: "Denied" } }),
          );
        return;
      }
      if (m === "account/rateLimits/updated")
        emit("limits", JSON.stringify(p.rateLimits));
      if (p?.threadId !== threadId) return;
      if (m === "turn/started") turnId = p.turn.id;
      if (m === "turn/completed" && p.turn.id === turnId) done.resolve(p.turn);
      if (m === "item/agentMessage/delta") {
        seen.add(p.itemId);
        emit("text", p.delta);
      }
      if (
        m === "item/completed" &&
        p.item.type === "agentMessage" &&
        !seen.has(p.item.id)
      )
        emit("text", p.item.text);
      if (
        m === "item/completed" &&
        !["agentMessage", "userMessage", "reasoning"].includes(p.item.type)
      )
        emit("tool", JSON.stringify(p.item));
      if (m === "item/started" && p.item.command)
        emit("command", p.item.command);
      if (m === "item/commandExecution/outputDelta") emit("log", p.delta);
      if (m === "turn/diff/updated") emit("diff", p.diff);
      if (m === "thread/tokenUsage/updated")
        emit("tokens", JSON.stringify(p.tokenUsage));
    };
    signal.throwIfAborted();
    const started = await r.call("turn/start", {
      threadId,
      input: input(j.text),
      model: j.model,
      effort: j.effort,
    });
    turnId = started.turn.id;
    run.steer = async (text) => {
      await r.call("turn/steer", {
        threadId,
        input: input(text),
        expectedTurnId: turnId,
      });
      emit("instruction", text);
    };
    const stop = () => {
      void r
        .call("turn/interrupt", { threadId, turnId })
        .catch(() => r.close());
      setTimeout(() => r.close(), 5000).unref();
    };
    signal.addEventListener("abort", stop, { once: true });
    if (signal.aborted) stop();
    const turn = await done.promise;
    signal.removeEventListener("abort", stop);
    if (turn.status !== "completed")
      throw Error(turn.error?.message || turn.status);
  });
}
async function claude(j: Job, cwd: string, run: Run) {
  const { emit, signal } = run;
  if (j.op === "sessions") {
    for (const s of await listSessions({
      dir: cwd,
      limit: 100,
      includeWorktrees: false,
    }))
      emit("session", s.summary || s.sessionId, s.sessionId);
    return;
  }
  if (j.native) {
    const sessions = await listSessions({ dir: cwd, includeWorktrees: false });
    if (!sessions.some((x) => x.sessionId === j.native))
      throw Error("Unknown session");
    if (j.op === "history") {
      emit("external", j.native!);
      for (const m of await getSessionMessages(j.native, { dir: cwd }))
        emit(m.type, JSON.stringify(m.message));
      return;
    }
  }
  if (!(await claudeStatus()).enabled)
    throw Error("Claude login or explicit opt-in required");
  const abortController = new AbortController();
  signal.throwIfAborted();
  signal.addEventListener("abort", () => abortController.abort(), {
    once: true,
  });
  const q = query({
    prompt: j.text,
    options: {
      cwd,
      env: cleanEnv(),
      abortController,
      model: j.model,
      effort: j.effort,
      resume: j.native,
      forkSession: j.fork,
      includePartialMessages: true,
      settingSources: [],
      permissionMode:
        j.policy === "read"
          ? "plan"
          : j.policy === "edit"
            ? "acceptEdits"
            : "default",
      tools: j.policy === "read" ? ["Read", "Grep", "Glob"] : undefined,
      canUseTool: async (tool, input) => {
        const a = await run.ask(JSON.stringify({ tool, cwd, input }, null, 2));
        if (
          tool === "AskUserQuestion" &&
          a.text &&
          Array.isArray(input.questions) &&
          input.questions.length === 1
        )
          return {
            behavior: "allow",
            updatedInput: {
              ...input,
              answers: { [input.questions[0].question]: a.text },
            },
          };
        return a.allow && j.policy !== "read"
          ? { behavior: "allow", updatedInput: input }
          : { behavior: "deny", message: a.text || "Denied" };
      },
    },
  });
  let result = false;
  for await (const e of q) {
    if (e.type === "system" && e.subtype === "init")
      emit("native", e.session_id);
    if (
      e.type === "stream_event" &&
      e.event.type === "content_block_delta" &&
      e.event.delta.type === "text_delta"
    )
      emit("text", e.event.delta.text);
    if (e.type === "assistant")
      for (const block of e.message.content)
        if (block.type === "tool_use") emit("tool", JSON.stringify(block));
    if (e.type === "user") emit("result", JSON.stringify(e.message.content));
    if (e.type === "rate_limit_event")
      emit("limits", JSON.stringify(e.rate_limit_info));
    if (e.type === "result") {
      result = true;
      emit(
        "tokens",
        JSON.stringify({
          usage: e.usage,
          models: Object.fromEntries(claudeModelLedger(e.modelUsage) ?? []),
        }),
      );
      if (e.is_error) throw Error(e.subtype);
    }
  }
  if (!result) throw Error("Claude exited without result");
}
export const providers = { codex, claude };
