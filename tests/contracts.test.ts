import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  mkdirSync,
  symlinkSync,
  realpathSync,
  readFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { job, redact, endpoint } from "../services/contracts.ts";
import {
  directory,
  localFile,
  catalog,
  execute,
  github,
} from "../services/workspace.ts";
import { claudeModelLedger } from "../services/ledger.ts";
const base = {
  id: crypto.randomUUID(),
  op: "create",
  project: "Unit",
  text: "Hi",
};
test("explicit visibility and restricted paths", () => {
  assert.throws(() => job.parse(base));
  for (const visibility of ["private", "public"])
    assert.equal(job.parse({ ...base, visibility }).visibility, visibility);
  for (const project of ["..", "../x", "x/y", "-rf", "a;echo", ".git", "/tmp"])
    assert.throws(() => job.parse({ ...base, visibility: "public", project }));
  assert.throws(() => endpoint("http://example.org"));
  assert.equal(github("https://x:y@github.com/org/repo"), undefined);
  assert.equal(github("git@github.com:org/repo.git"), "org/repo");
  assert(!redact("token=abc1234").includes("abc1234"));
});
test("real workspace, symlinks, preservation and read boundaries", async () => {
  const root = realpathSync(mkdtempSync(tmpdir() + "/pilot-")),
    cwd = root + "/Unit";
  mkdirSync(cwd);
  symlinkSync("/tmp", root + "/Escape");
  symlinkSync("/etc/passwd", cwd + "/out");
  writeFileSync(cwd + "/.env", "hidden");
  writeFileSync(cwd + "/file", "ok");
  assert.throws(() => directory(root, "Escape"));
  assert.throws(() => directory(root, "Unit", true));
  for (const path of [".env", "../Unit/.env", "out", "/etc/passwd"])
    assert.throws(() => localFile(cwd, path));
  assert.deepEqual(
    (await catalog(root)).map((x) => x.name),
    ["Unit"],
  );
  const logs: string[] = [];
  await execute(root, job.parse({ ...base, op: "files" }), {
    emit: (_, s) => logs.push(s),
    ask: async () => {
      throw Error();
    },
    signal: new AbortController().signal,
  });
  assert.deepEqual(logs, ["file"]);
});
test("usage preserves unknown counts", () => {
  assert.equal(claudeModelLedger({}), undefined);
  assert.deepEqual(
    claudeModelLedger({
      m: { inputTokens: 2, cacheReadInputTokens: 1, outputTokens: 4 },
    })?.get("m"),
    { input: 3, output: 4 },
  );
});
test("installed app-server schema", { skip: !process.env.DP_CONTRACT }, () => {
  const dir = mkdtempSync(tmpdir() + "/codex-schema-");
  execFileSync("codex", ["app-server", "generate-json-schema", "--out", dir]);
  for (const [name, methods] of Object.entries({
    ClientRequest:
      "initialize thread/list thread/start thread/read thread/resume thread/fork turn/start turn/steer turn/interrupt model/list account/read account/rateLimits/read",
    ServerRequest:
      "item/commandExecution/requestApproval item/fileChange/requestApproval item/tool/requestUserInput",
    ServerNotification:
      "item/agentMessage/delta account/rateLimits/updated turn/completed",
  })) {
    const set = JSON.parse(
      readFileSync(dir + "/" + name + ".json", "utf8"),
    ).oneOf.map((m: any) => m.properties.method.enum[0]);
    for (const method of methods.split(" "))
      assert(set.includes(method), method);
  }
});
import { applyFetched } from "../services/workspace.ts";
test("Git integration fast-forwards and refuses dirty or divergent trees", async () => {
  const cwd = mkdtempSync(tmpdir() + "/pilot-git-");
  const g = (...a: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Pilot",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgSign=false",
        "-c",
        "core.hooksPath=/dev/null",
        ...a,
      ],
      { cwd, encoding: "utf8" },
    ).trim();
  g("init", "-q", "-b", "main");
  function commit(content: string) {
    writeFileSync(cwd + "/file", content);
    g("add", "--", "file");
    g("commit", "-qm", content);
    return g("rev-parse", "HEAD");
  }
  const base = commit("base");
  g("switch", "-q", "-c", "cloud");
  const next = commit("remote");
  g("switch", "-q", "main");
  writeFileSync(cwd + "/file", "dirty");
  await assert.rejects(applyFetched(cwd, "main", base, next));
  assert.equal(readFileSync(cwd + "/file", "utf8"), "dirty");
  const local = commit("local");
  await assert.rejects(applyFetched(cwd, "main", local, next));
  assert.equal(g("rev-parse", "HEAD"), local);
  g("switch", "-q", "-c", "clean", base);
  await applyFetched(cwd, "clean", base, next);
  assert.equal(g("rev-parse", "HEAD"), next);
});
test("provider dispatch rejects unknown object members", () => {
  for (const provider of ["constructor", "__proto__", "toString", "other"])
    assert.throws(() => job.parse({ ...base, op: "prompt", provider }));
});
