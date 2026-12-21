import { codexStatus, claudeStatus, providers } from "../services/providers.ts";
import { job } from "../services/contracts.ts";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
const cwd = realpathSync(mkdtempSync(tmpdir() + "/devpilot-"));
execFileSync("git", ["init", "-q"], { cwd });
const c = await codexStatus();
console.log({
  login: c.authenticated,
  models: c.models.length,
  limits: !!c.limits,
  enabled: c.enabled,
  claude: await claudeStatus(),
});
if (!c.enabled) throw Error("ChatGPT login required");
let native = "",
  output = "";
for (const op of ["prompt", "prompt", "sessions", "history"] as const) {
  const j = job.parse({
    op,
    project: "Smoke",
    id: crypto.randomUUID(),
    mode: "mac",
    native: op === "sessions" ? undefined : native || undefined,
    text: "Return only PILOT_OK. Do not run tools.",
  });
  await providers.codex(j, cwd, {
    signal: AbortSignal.timeout(90000),
    ask: async () => {
      throw Error("Denied");
    },
    emit: (k, s, key) => {
      if (k === "native") native = s;
      if (k === "text") output += s;
      console.log(op, k, s.length, key === native);
    },
  });
  if (op === "prompt" && !output.includes("PILOT_OK"))
    throw Error("Unexpected response");
  output = "";
}
