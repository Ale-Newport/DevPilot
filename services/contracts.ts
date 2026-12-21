import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
export const secret = () => randomBytes(32).toString("base64url");
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const project = z
  .string()
  .regex(/^[\p{L}\d_][\p{L}\d_ .-]{0,99}$/u)
  .refine((s) => s === s.trim() && !s.endsWith(".") && !s.endsWith(".git"));
export const repo = z
  .string()
  .regex(/^[a-zA-Z0-9][\w-]{0,38}\/[\w-][\w.-]{0,99}$/);
export const host = z.enum(["mac", "cloud"]);
export type Host = z.infer<typeof host>;
export const job = z
  .strictObject({
    id: z.uuid(),
    project,
    mode: z.enum(["auto", "mac", "cloud"]).default("auto"),
    op: z.enum([
      "prompt",
      "create",
      "clone",
      "status",
      "diff",
      "log",
      "commit",
      "push",
      "pull",
      "reconcile",
      "branch",
      "switch",
      "pr",
      "issues",
      "checks",
      "releases",
      "runs",
      "repos",
      "files",
      "read",
      "sessions",
      "history",
      "test",
      "schemes",
      "build",
      "release",
      "archive",
      "xctest",
      "simulators",
    ]),
    provider: z.enum(["claude", "codex"]).default("codex"),
    model: z
      .string()
      .regex(/^[\w.:[\]/-]{1,128}$/)
      .optional(),
    effort: z.enum(["low", "medium", "high"]).optional(),
    policy: z.enum(["read", "supervised", "edit"]).default("read"),
    visibility: z.enum(["private", "public"]).optional(),
    text: z.string().max(80000).default(""),
    arg: z.string().max(512).default(""),
    native: z.uuid().optional(),
    fork: z.boolean().default(false),
    source: z.uuid().optional(),
  })
  .superRefine((j, c) => {
    if (
      (j.op === "create" &&
        (!j.visibility || !/^[\w-][\w.-]*$/.test(j.project))) ||
      (["create", "prompt"].includes(j.op) && !j.text.trim()) ||
      (["clone", "reconcile"].includes(j.op) &&
        !repo.safeParse(j.arg).success) ||
      (j.op === "history" && !j.native) ||
      (j.op === "reconcile" &&
        (j.mode !== "mac" || !/^\w[\w./-]*$/.test(j.text))) ||
      (j.native &&
        (j.mode === "auto" || !["history", "prompt"].includes(j.op))) ||
      (j.source && j.op !== "prompt")
    )
      c.addIssue({ code: "custom", message: "Invalid operation" });
  });
export type Job = z.infer<typeof job>;
export const action = z.strictObject({
  id: z.uuid(),
  command: z.enum(["cancel", "answer", "steer"]),
  question: z.uuid().optional(),
  allow: z.boolean().optional(),
  text: z.string().max(12000).default(""),
});
export type Action = z.infer<typeof action>;
export type Emit = (kind: string, body: string, key?: string) => void;
export type Run = {
  signal: AbortSignal;
  emit: Emit;
  ask: (s: string) => Promise<Action>;
  steer?: (text: string) => Promise<void>;
};
export function redact(s: string) {
  return s
    .replace(
      /-----BEGIN [^-]+PRIVATE KEY-----[\s\S]*?(?:-----END [^-]+PRIVATE KEY-----|$)/g,
      "[private key]",
    )
    .replace(
      /(?:gh[pousr]_|github_pat_|sk-|AKIA|Bearer\s+)[\w./+=-]{10,}/gi,
      "[redacted]",
    )
    .replace(
      /((?:password|secret|api[_-]?key|token)["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
      "$1[redacted]",
    )
    .replace(/https?:\/\/[^/\s]+@/g, "https://[redacted]@");
}
export function endpoint(raw: string) {
  const u = new URL(raw);
  if (
    u.username ||
    u.password ||
    u.pathname !== "/" ||
    u.search ||
    u.hash ||
    !(
      u.protocol === "https:" ||
      (u.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(u.hostname))
    )
  )
    throw Error("Use HTTPS or loopback");
  return u.origin;
}
export function targets(mode: Job["mode"], macConnected: boolean) {
  return mode === "auto" ? (macConnected ? ["mac"] : ["cloud"]) : [mode];
}
