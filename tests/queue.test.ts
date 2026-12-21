import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { Queue, openDB } from "../services/store.ts";
import { job, hash, secret } from "../services/contracts.ts";
import { spawn } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
import { setTimeout as wait } from "node:timers/promises";
function fixture() {
  const path = mkdtempSync(tmpdir() + "/devpilot-test-"),
    db = openDB(path),
    q = new Queue(db),
    code = secret();
  db.prepare("INSERT INTO pairs VALUES(?,?)").run(
    hash(code),
    Date.now() + 10000,
  );
  return { db, q, code, path };
}
test("pair once, idempotency, fencing, restart and conflicting Unicode names", () => {
  const { q, code, db, path } = fixture(),
    d = q.pair(code);
  assert.throws(() => q.pair(code));
  const j = job.parse({
    id: crypto.randomUUID(),
    project: "Demo",
    op: "status",
  });
  q.enqueue(j, d.id);
  q.enqueue(j, d.id);
  assert.throws(() => q.enqueue({ ...j, op: "pull" }, d.id));
  const b = { ...j, project: "demo", id: crypto.randomUUID() };
  q.enqueue(b, d.id);
  const key = q.claim(j.id, "mac")!;
  assert(key);
  assert(!q.claim(b.id, "cloud"));
  assert(!q.change(j.id, "stale", "completed"));
  q.change(j.id, key, "running");
  db.close();
  const next = new Queue(openDB(path));
  next.recover();
  assert.equal(next.valid(j.id, key, "mac")?.status, "lost");
  assert(!next.change(j.id, key, "completed"));
  assert(!next.claim(b.id, "cloud"));
  next.db.close();
});
test("real HTTP pairing, two simulated runners, approval, disconnect, revoke", async (t) => {
  const { path, db, code } = fixture(),
    port = 20000 + Math.floor(Math.random() * 20000),
    base = "http://127.0.0.1:" + port,
    mac = secret(),
    cloud = secret();
  const child = spawn(process.execPath, ["services/hub.ts"], {
    env: {
      ...process.env,
      DP_STATE: path,
      DP_PORT: String(port),
      DP_MAC: mac,
      DP_CLOUD: cloud,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => {
    child.kill();
    db.close();
  });
  await once(child.stdout, "data", { signal: AbortSignal.timeout(6000) });
  let key = "";
  const post = (route: string, data: object) =>
    fetch(base + "/v1/" + route, {
      method: "POST",
      headers: { Authorization: "Bearer " + key },
      body: JSON.stringify(data),
    });
  assert.equal((await post("jobs", {})).status, 401);
  const d = (await (await post("pair", { code })).json()) as any;
  key = d.key;
  const connect = async (k: string) => {
    const w = new WebSocket(base.replace("http", "ws") + "/v1/agent", {
      headers: { authorization: "Bearer " + k },
    });
    t.after(() => w.terminate());
    await once(w, "open");
    return w;
  };
  const a = await connect(mac),
    b = await connect(cloud);
  const next = async (s: WebSocket) =>
    JSON.parse(
      (
        await once(s, "message", { signal: AbortSignal.timeout(6000) })
      )[0].toString(),
    );
  const j = {
    id: crypto.randomUUID(),
    op: "prompt",
    text: "Hi",
    project: "Unit",
  };
  const p = next(a);
  assert((await post("jobs", j)).ok);
  const { lease } = await p,
    info = { id: j.id, lease };
  const start = next(a);
  a.send(JSON.stringify({ ...info, type: "ready", ok: true }));
  assert.equal((await start).type, "start");
  const question = crypto.randomUUID();
  a.send(
    JSON.stringify({
      ...info,
      type: "event",
      kind: "approval",
      key: question,
      body: "command",
    }),
  );
  const answer = next(a);
  await post("control", {
    id: j.id,
    command: "answer",
    allow: false,
    question,
  });
  assert.equal((await answer).allow, false);
  a.terminate();
  await wait(100);
  const check = next(b);
  await post("jobs", { ...j, id: crypto.randomUUID(), project: "Other" });
  assert.equal((await check).job.project, "Other");
  assert.equal(
    db.prepare("SELECT status FROM tasks WHERE id=?").get(j.id)?.status,
    "lost",
  );
  await post("revoke", { id: d.id });
  assert.equal((await post("jobs", j)).status, 401);
});
