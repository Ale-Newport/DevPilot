import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { hash, secret, job, redact, type Job, type Host } from "./contracts.ts";
export function openDB(
  path = process.env.DP_STATE || homedir() + "/.devpilot",
) {
  process.umask(0o077);
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path + "/hub.sqlite");
  db.exec(
    "PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL",
  );
  if (db.prepare("pragma user_version").get()?.user_version === 0)
    db.exec(`
 BEGIN IMMEDIATE;
 CREATE TABLE devices(id TEXT PRIMARY KEY, digest TEXT UNIQUE,expires INTEGER, push TEXT);
 CREATE TABLE pairs(digest TEXT PRIMARY KEY,expires INTEGER);
 CREATE TABLE tasks(id TEXT PRIMARY KEY,project TEXT,lockKey TEXT,owner TEXT,spec TEXT,status TEXT,host TEXT,lease TEXT,created INTEGER,updated INTEGER,reason TEXT);
 CREATE UNIQUE INDEX busy ON tasks(lockKey) WHERE status IN ('checking','running','lost','waiting');
 CREATE TABLE events(seq INTEGER PRIMARY KEY AUTOINCREMENT,task TEXT,kind TEXT,body TEXT,key TEXT,at INTEGER);
 CREATE INDEX history ON events(task,seq);
 CREATE TABLE audit(at INTEGER,device TEXT,method TEXT);
 CREATE TABLE hosts(name TEXT PRIMARY KEY,info TEXT,at INTEGER);
 PRAGMA user_version=1;
 COMMIT;`);
  if (db.prepare("pragma user_version").get()?.user_version !== 1)
    throw Error("Database version");
  return db;
}
export class Queue {
  db: DatabaseSync;
  constructor(db: DatabaseSync) {
    this.db = db;
  }
  pair(code: string) {
    const key = secret(),
      id = crypto.randomUUID();
    const ok = this.db
      .prepare("DELETE FROM pairs WHERE digest=? AND expires>?")
      .run(hash(code), Date.now());
    if (!ok.changes) throw Error("Invalid code");
    this.db
      .prepare("INSERT INTO devices VALUES(?,?,?,NULL)")
      .run(id, hash(key), Date.now() + 30 * 86400000);
    return { key, id };
  }
  enqueue(j: Job, owner: string) {
    const old = this.db
      .prepare("SELECT owner,spec FROM tasks WHERE id=?")
      .get(j.id);
    if (old) {
      if (old.owner !== owner || old.spec !== JSON.stringify(j))
        throw Error("Different request");
      return;
    }
    if (j.native && !j.fork && j.op === "prompt") {
      const row = this.db
        .prepare(
          "SELECT 1 FROM events e JOIN tasks t ON e.task=t.id WHERE kind='native' AND body=? AND host=? AND project=? AND json_extract(spec,'$.provider')=? AND status in ('completed','cancelled','failed')",
        )
        .get(j.native, j.mode, j.project, j.provider);
      if (!row) throw Error("Fork external sessions");
    }
    this.db
      .prepare(
        "INSERT INTO tasks VALUES(?,?,?,?,?,'queued',NULL,NULL,?,?,NULL)",
      )
      .run(
        j.id,
        j.project,
        j.project.normalize("NFD").toLowerCase(),
        owner,
        JSON.stringify(j),
        Date.now(),
        Date.now(),
      );
  }
  recover(host?: Host) {
    this.db
      .prepare(
        "UPDATE tasks SET status=CASE WHEN status='checking' THEN 'queued' ELSE 'lost' END,updated=? WHERE status IN ('checking','running','waiting') AND (? IS NULL OR host=?)",
      )
      .run(Date.now(), host ?? null, host ?? null);
  }
  claim(id: string, host: Host) {
    const lease = secret();
    return this.db
      .prepare(
        "UPDATE OR IGNORE tasks SET status='checking',host=?,lease=?,updated=? WHERE id=? AND status='queued' AND EXISTS (SELECT 1 FROM devices WHERE devices.id=tasks.owner AND expires>?) AND (created>? OR json_extract(spec,'$.op')='reconcile')",
      )
      .run(host, lease, Date.now(), id, Date.now(), Date.now() - 3600000)
      .changes
      ? lease
      : null;
  }
  change(
    id: string,
    lease: string,
    status: string,
    reason: string | null = null,
  ) {
    return !!this.db
      .prepare(
        "UPDATE tasks SET status=?,reason=?,updated=? WHERE id=? AND lease=? AND status IN ('checking','running','waiting')",
      )
      .run(status, reason, Date.now(), id, lease).changes;
  }
  valid(id: string, lease: string, host: Host) {
    return this.db
      .prepare("SELECT * FROM tasks WHERE id=? AND lease=? AND host=?")
      .get(id, lease, host);
  }
  expire() {
    this.db
      .prepare(
        "UPDATE tasks SET status='expired',updated=? WHERE status='queued' AND ((created<? AND json_extract(spec,'$.op')!='reconcile') OR NOT EXISTS (SELECT 1 FROM devices WHERE devices.id=tasks.owner AND expires>?))",
      )
      .run(Date.now(), Date.now() - 3600000, Date.now());
  }
  event(id: string, kind: string, body: string, key = "") {
    this.db
      .prepare("INSERT INTO events(task,kind,body,key,at) VALUES (?,?,?,?,?)")
      .run(id, kind, body, key, Date.now());
  }
  state(after: number) {
    const rows = this.db
      .prepare(
        "SELECT id,spec,status,host,created,updated,reason FROM tasks ORDER BY updated DESC LIMIT 300",
      )
      .all();
    const events = this.db
      .prepare("SELECT * FROM events WHERE seq>? ORDER BY seq LIMIT 100")
      .all(after);
    const tasks = rows.map(({ spec, ...r }) => {
      const j = job.parse(JSON.parse(String(spec)));
      return {
        ...r,
        project: j.project,
        provider: j.provider,
        model: j.model,
        op: j.op,
        mode: j.mode,
        text: redact(j.text).slice(0, 200),
      };
    });
    return { tasks, events, more: events.length === 100 };
  }
}
