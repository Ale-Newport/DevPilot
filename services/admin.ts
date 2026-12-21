import { backup } from "node:sqlite";
import { openDB } from "./store.ts";
import { endpoint, hash, secret } from "./contracts.ts";
import qr from "qrcode-terminal";
import { existsSync } from "node:fs";
const db = openDB();
const [verb, arg] = process.argv.slice(2);
switch (verb) {
  case "pair": {
    const url = endpoint(arg || process.env.DP_PUBLIC_URL || "");
    const code = secret();
    db.prepare("DELETE FROM pairs").run();
    db.prepare("INSERT INTO pairs VALUES(?,?)").run(
      hash(code),
      Date.now() + 300000,
    );
    qr.generate(JSON.stringify({ url, code }), { small: true });
    console.log(url, code);
    break;
  }
  case "backup":
    if (!arg || existsSync(arg)) throw Error("Choose a new backup file");
    await backup(db, arg);
    break;
  case "devices":
    console.table(db.prepare("SELECT id,expires FROM devices").all());
    break;
  case "revoke":
    db.prepare("DELETE FROM devices WHERE id=?").run(arg);
    break;
  case "lost":
    console.table(
      db.prepare("SELECT id,project,host FROM tasks WHERE status='lost'").all(),
    );
    break;
  case "resolve":
    if (process.argv[4] !== "--process-stopped")
      throw Error("Inspect the runner first");
    db.prepare(
      "UPDATE tasks SET status='failed',reason='Reviewed by operator',updated=? WHERE id=? AND status='lost'",
    ).run(Date.now(), arg);
    break;
  case "prune": {
    const cutoff = Date.now() - 90 * 86400000;
    db.prepare(
      "DELETE FROM events WHERE task IN (SELECT id FROM tasks WHERE updated<? AND status IN ('failed','completed','cancelled','expired'))",
    ).run(cutoff);
    db.prepare("DELETE FROM audit WHERE at<?").run(cutoff);
    db.prepare(
      "UPDATE tasks SET spec=json_set(spec,'$.text','archived') WHERE updated<? AND status IN ('failed','completed','cancelled','expired')",
    ).run(cutoff);
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    break;
  }
  default:
    throw Error("pair | devices | revoke | lost | resolve | backup | prune");
}
db.close();
