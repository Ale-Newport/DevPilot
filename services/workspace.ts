import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { join, resolve } from "node:path";
import { constants, realpathSync, lstatSync, existsSync } from "node:fs";
import { readdir, open, mkdir, writeFile, stat } from "node:fs/promises";
import { project, repo, type Job, type Run } from "./contracts.ts";
import { cleanEnv, providers, claudeStatus, withCodex } from "./providers.ts";
const gitFlags = [
  "-c",
  "core.hooksPath=/dev/null",
  "-c",
  "core.fsmonitor=false",
  "-c",
  "protocol.ext.allow=never",
  "-c",
  "protocol.file.allow=never",
];
export async function cmd(cwd: string, bin: string, ...args: string[]) {
  return (
    await promisify(execFile)(
      bin,
      bin === "git" ? [...gitFlags, ...args] : args,
      {
        cwd,
        env: {
          ...cleanEnv(),
          GIT_TERMINAL_PROMPT: "0",
          GH_PROMPT_DISABLED: "1",
          GIT_OPTIONAL_LOCKS: "0",
        },
        timeout: 30000,
        maxBuffer: 1024 * 1024,
      },
    )
  ).stdout.trimEnd();
}
const git = (cwd: string, ...a: string[]) => cmd(cwd, "git", ...a);
export const sensitive =
  /(^|\/)(\.|node_modules$|build$|dist$)|credential|secret|password|token|id_rsa|id_ed25519|\.env|\.p(8|12|em)$|\.(db|key|sqlite[0-9]*|cer|mobileprovision|keystore)$/i;
export function directory(root: string, name: string, fresh = false) {
  const path = join(realpathSync(root), project.parse(name));
  if (fresh) {
    if (lstatSync(path, { throwIfNoEntry: false }))
      throw Error("Project exists");
    return path;
  }
  if (realpathSync(path) !== path || !lstatSync(path).isDirectory())
    throw Error("Outside workspace");
  const g = join(path, ".git");
  if (lstatSync(g, { throwIfNoEntry: false }) && !lstatSync(g).isDirectory())
    throw Error("External git directory");
  return path;
}
export function localFile(cwd: string, path: string) {
  const full = resolve(cwd, path);
  if (
    !full.startsWith(cwd + "/") ||
    sensitive.test(path) ||
    realpathSync(full) !== full ||
    !lstatSync(full).isFile() ||
    lstatSync(full).nlink !== 1
  )
    throw Error("Restricted file");
  return full;
}
export function github(url: string) {
  const match =
    /^(?:git@github\.com:|https:\/\/github\.com\/)([^/]+\/[^/]+)$/.exec(url);
  return repo.safeParse(match?.[1].replace(/\.git$/, "")).data;
}
export async function snapshot(cwd: string) {
  const files = await readdir(cwd);
  const tech = files.filter((f) =>
    /\.xcodeproj$|\.xcworkspace$|^(package.json|go.mod|Cargo.toml|Package.swift|pyproject.toml|build.gradle|Gemfile)$/.test(
      f,
    ),
  );
  const modified = (await stat(cwd)).mtimeMs;
  if (!files.includes(".git")) return { tech, modified };
  const [branch, head, status, origin] = await Promise.all(
    [
      ["branch", "--show-current"],
      ["rev-parse", "--verify", "HEAD"],
      ["status", "--porcelain"],
      ["remote", "get-url", "origin"],
    ].map((args) => git(cwd, ...args).catch(() => undefined)),
  );
  return {
    tech,
    modified,
    branch,
    head,
    dirty: status === undefined ? undefined : !!status,
    repo: github(origin || ""),
  };
}
export async function catalog(root: string) {
  const result = [];
  for (const dir of await readdir(root, { withFileTypes: true })) {
    if (!dir.isDirectory() || !project.safeParse(dir.name).success) continue;
    try {
      result.push({
        name: dir.name,
        ...(await snapshot(directory(root, dir.name))),
      });
    } catch {}
  }
  return result;
}
const apple = new Set([
  "schemes",
  "build",
  "release",
  "archive",
  "xctest",
  "simulators",
]);
function isFresh(root: string, j: Job) {
  return (
    ["create", "clone"].includes(j.op) ||
    (j.op === "reconcile" &&
      !lstatSync(join(root, project.parse(j.project)), {
        throwIfNoEntry: false,
      }))
  );
}
export async function fastForward(cwd: string, branch: string, remote: string) {
  const info = await snapshot(cwd);
  if (!info.head || info.dirty !== false || info.branch !== branch)
    throw Error("Sync conflict: dirty tree or different branch");
  await git(cwd, "fetch", "--no-tags", remote, "refs/heads/" + branch);
  const next = await git(cwd, "rev-parse", "FETCH_HEAD");
  return applyFetched(cwd, branch, info.head, next);
}
export async function applyFetched(
  cwd: string,
  branch: string,
  head: string,
  next: string,
) {
  if (![head, next].every((s) => /^[0-9a-f]{40,64}$/.test(s)))
    throw Error("Invalid revision");
  await git(cwd, "merge-base", "--is-ancestor", head, next);
  if (
    (await git(cwd, "status", "--porcelain")) ||
    (await git(cwd, "rev-parse", "HEAD")) !== head ||
    (await git(cwd, "branch", "--show-current")) !== branch
  )
    throw Error("Workspace changed");
  await git(cwd, "merge", "--ff-only", "--no-edit", next);
  return next;
}
export async function probe(root: string, j: Job) {
  const fresh = isFresh(root, j);
  const path = directory(root, j.project, fresh);
  if (apple.has(j.op)) {
    if (process.platform !== "darwin") throw Error("Mac required");
    await cmd(root, "xcodebuild", "-version");
  }
  if (
    [
      "create",
      "clone",
      "push",
      "pr",
      "issues",
      "checks",
      "releases",
      "runs",
      "repos",
    ].includes(j.op)
  )
    await cmd(root, "gh", "auth", "status", "-h", "github.com");
  if (["create", "prompt"].includes(j.op)) {
    const ok =
      j.provider === "claude"
        ? (await claudeStatus()).enabled
        : await withCodex(
            async (r) =>
              (await r.call("account/read", { refreshToken: false })).account
                ?.type === "chatgpt",
          );
    if (!ok) throw Error("Authentication required");
  }
  return path;
}
async function consoleRun(cwd: string, run: Run, bin: string, args: string[]) {
  run.signal.throwIfAborted();
  run.emit("command", [bin, ...args].join(" "));
  const child = spawn(bin, args, {
    cwd,
    env: cleanEnv(),
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr])
    stream.setEncoding("utf8").on("data", (s) => run.emit("log", s));
  const stop = () => {
    try {
      if (child.pid) process.kill(-child.pid, "SIGTERM");
    } catch {}
  };
  run.signal.addEventListener("abort", stop, { once: true });
  try {
    await new Promise<void>((ok, fail) => {
      child.once("error", fail);
      child.once("close", (code) =>
        code === 0 ? ok() : fail(Error("Exit " + code)),
      );
    });
  } finally {
    run.signal.removeEventListener("abort", stop);
  }
}
export async function execute(root: string, j: Job, run: Run) {
  const cwd = directory(root, j.project, isFresh(root, j));
  const { emit, signal } = run;
  const g = (...a: string[]) => git(cwd, ...a);
  const gh = (...a: string[]) => cmd(cwd, "gh", ...a);
  signal.throwIfAborted();
  if (j.op === "reconcile") {
    const origin = repo.parse(j.arg);
    const login = await cmd(root, "gh", "api", "user", "--jq", ".login");
    if (login.toLowerCase() !== origin.split("/")[0].toLowerCase())
      throw Error("Manual sync required for external owner");
    if (!existsSync(cwd)) {
      await cmd(
        root,
        "gh",
        "repo",
        "clone",
        origin,
        cwd,
        "--",
        "--branch",
        j.text,
      );
    } else {
      if ((await snapshot(cwd)).repo !== origin)
        throw Error("Sync conflict: different origin");
      await fastForward(cwd, j.text, "https://github.com/" + origin + ".git");
    }
    emit("checkpoint", JSON.stringify(await snapshot(cwd)));
    return;
  }
  if (j.op === "clone") {
    await cmd(root, "gh", "repo", "clone", repo.parse(j.arg), cwd);
    emit("result", "Cloned " + j.arg);
    return;
  }
  if (j.op === "create") {
    await mkdir(cwd);
    await g("init", "-b", "main");
    await writeFile(join(cwd, "README.md"), "# " + j.project + "\n", {
      flag: "wx",
    });
    await writeFile(
      join(cwd, ".gitignore"),
      ".env*\n*.pem\n*.p8\n*.key\n*.sqlite*\nnode_modules/\n.build/\nDerivedData/\n.DS_Store\n",
      { flag: "wx" },
    );
    await g("add", "--", "README.md", ".gitignore");
    await g("commit", "-m", "Initialize project");
    signal.throwIfAborted();
    emit(
      "result",
      await gh(
        "repo",
        "create",
        j.project,
        "--" + j.visibility,
        "--source=.",
        "--remote=origin",
      ),
    );
    await g("push", "-u", "origin", "main");
    emit("published", repo.parse((await snapshot(cwd)).repo), "main");
  }
  if (["prompt", "create", "sessions", "history"].includes(j.op)) {
    try {
      if (j.provider === "codex") await providers.codex(j, cwd, run);
      else if (j.provider === "claude") await providers.claude(j, cwd, run);
      else throw Error("Unsupported provider");
    } finally {
      emit("checkpoint", JSON.stringify(await snapshot(cwd)));
    }
    return;
  }
  if (j.op === "files") {
    const walk = async (dir: string, prefix = "") => {
      for (const f of await readdir(dir, { withFileTypes: true })) {
        const path = prefix + f.name;
        if (
          sensitive.test(path) ||
          f.isSymbolicLink() ||
          files.length >= 4000 ||
          path.length > 500
        )
          continue;
        if (f.isDirectory()) await walk(join(dir, f.name), path + "/");
        else if (f.isFile()) files.push(path);
      }
    };
    const files: string[] = [];
    await walk(cwd);
    emit("files", files.join("\n"));
    return;
  }
  if (j.op === "read") {
    const file = await open(
      localFile(cwd, j.arg),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const b = Buffer.alloc(64000);
      const n = (await file.read(b)).bytesRead;
      if (b.includes(0, 0) && b.subarray(0, n).includes(0))
        throw Error("Binary");
      emit("code", b.toString("utf8", 0, n));
    } finally {
      await file.close();
    }
    return;
  }
  if (j.op === "test")
    return consoleRun(
      cwd,
      run,
      existsSync(join(cwd, "Package.swift")) ? "swift" : "npm",
      ["test"],
    );
  if (apple.has(j.op)) {
    if (process.platform !== "darwin") throw Error("Xcode unavailable");
    if (j.op === "simulators")
      return consoleRun(cwd, run, "xcrun", [
        "simctl",
        "list",
        "devices",
        "available",
      ]);
    if (j.op === "schemes")
      return consoleRun(cwd, run, "xcodebuild", ["-list"]);
    const scheme = project.parse(j.arg);
    return consoleRun(cwd, run, "xcodebuild", [
      "-scheme",
      scheme,
      "-configuration",
      ["release", "archive"].includes(j.op) ? "Release" : "Debug",
      "-destination",
      j.op === "xctest"
        ? process.env.DP_SIM || "platform=iOS Simulator,name=iPhone 17"
        : "generic/platform=iOS",
      j.op === "archive" ? "archive" : j.op === "xctest" ? "test" : "build",
    ]);
  }
  if (j.op === "repos") {
    emit("result", await gh("repo", "list", "--limit", "500"));
    return;
  }
  if (!existsSync(join(cwd, ".git"))) throw Error("Git repository required");
  const result = (s: string) => emit("result", s || "OK · Sin cambios");
  switch (j.op) {
    case "log":
      return result(await g("log", "-40", "--oneline", "--decorate"));
    case "status":
      return result(
        [
          await g("status", "--short", "--branch"),
          await g("worktree", "list"),
        ].join("\n"),
      );
    case "diff":
      return emit(
        "diff",
        (await g("diff", "--no-ext-diff", "--no-textconv", "HEAD", "--")) ||
          "Sin cambios en archivos versionados",
      );
    case "branch":
    case "switch": {
      if (!/^[\w][\w./-]*$/.test(j.arg) || (await g("status", "--porcelain")))
        throw Error("Invalid branch or dirty workspace");
      return result(
        await g("switch", ...(j.op === "branch" ? ["-c"] : []), j.arg),
      );
    }
    case "commit": {
      if (!j.text.trim()) throw Error("Commit message required");
      const paths = (await g("diff", "--name-only", "HEAD", "-z"))
        .split("\0")
        .filter(Boolean);
      if (!paths.length || paths.some((p) => sensitive.test(p)))
        throw Error("Empty or sensitive change");
      return result(await g("commit", "-am", j.text));
    }
  }
  const origin = repo.parse((await snapshot(cwd)).repo);
  const url = "https://github.com/" + origin + ".git";
  switch (j.op) {
    case "push": {
      const branch = await g("branch", "--show-current");
      await g("push", url, "HEAD:refs/heads/" + branch);
      emit("published", origin, branch);
      return;
    }
    case "pull": {
      if (await g("status", "--porcelain")) throw Error("Local changes");
      return result(
        await fastForward(cwd, await g("branch", "--show-current"), url),
      );
    }
    case "pr":
      return result(
        await gh("pr", "create", "--draft", "--fill", "--repo", origin),
      );
    case "checks":
      return result(await gh("pr", "checks"));
    case "issues":
      return result(await gh("issue", "list"));
    case "runs":
      return result(await gh("run", "list"));
    case "releases":
      return result(await gh("release", "list"));
    default:
      throw Error("Unsupported");
  }
}
