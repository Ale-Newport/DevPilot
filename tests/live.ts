// Opt-in local integration. A single short model turn uses ChatGPT plan quota.
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { openDB, Queue } from "../services/store.ts";
import { secret, hash } from "../services/contracts.ts";
import assert from "node:assert/strict";
const path = mkdtempSync(tmpdir() + "/pilot-live-");
const root = path + "/work",
  cwd = root + "/Fixture";
mkdirSync(cwd, { recursive: true });
execFileSync("git", ["init", "-q", "-b", "main"], { cwd });
writeFileSync(cwd + "/README.md", "Fixture\n");
const db = openDB(path),
  q = new Queue(db),
  code = secret(),
  mac = secret(),
  port = 20000 + Math.floor(Math.random() * 20000);
db.prepare("INSERT INTO pairs VALUES(?,?)").run(hash(code), Date.now() + 60000);
const { key } = q.pair(code);
const url = "http://127.0.0.1:" + port;
const hub = spawn(process.execPath, ["services/hub.ts"], {
  env: { ...process.env, DP_STATE: path, DP_MAC: mac, DP_PORT: String(port) },
  stdio: ["ignore", "pipe", "inherit"],
});
let agent;
try {
  await once(hub.stdout, "data", { signal: AbortSignal.timeout(10000) });
  agent = spawn(process.execPath, ["services/agent.ts"], {
    env: { ...process.env, DP_ROOT: root, DP_KEY: mac, DP_URL: url },
    stdio: "inherit",
  });
  const headers = { Authorization: "Bearer " + key };
  for (const op of ["status", "prompt", "sessions"]) {
    const id = crypto.randomUUID();
    const response = await fetch(url + "/v1/jobs", {
      method: "POST",
      headers,
      body: JSON.stringify({
        id,
        op,
        project: "Fixture",
        text: op === "prompt" ? "Reply only PILOT_OK. Use no tools." : "",
      }),
    });
    assert(response.ok);
    const until = Date.now() + 120000;
    for (;;) {
      await wait(500);
      const state: any = await (
        await fetch(url + "/v1/state?after=0", { headers })
      ).json();
      const j = state.tasks.find((v: any) => v.id === id);
      if (j.status === "completed") {
        assert.equal(j.host, "mac");
        const events = state.events.filter((v: any) => v.task === id);
        if (op === "prompt")
          assert(
            events
              .filter((v: any) => v.kind === "text")
              .map((v: any) => v.body)
              .join("")
              .includes("PILOT_OK"),
          );
        if (op === "sessions")
          assert(events.some((v: any) => v.kind === "session"));
        console.log(
          "verified",
          op,
          j.host,
          events.map((v: any) => v.kind),
        );
        break;
      }
      if (["failed", "lost"].includes(j.status) || Date.now() > until)
        throw Error(op + " " + j.status + " " + j.reason);
    }
  }
} finally {
  agent?.kill();
  hub.kill();
  db.close();
}
