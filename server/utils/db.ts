import { DatabaseSync } from "node:sqlite";
import { SCHEMA } from "../db/schema";
import { seedDemoData } from "./seed";

// Add 1 to VERSION whenever SCHEMA or the seed data changes. The database is then
// rebuilt, and the data in it is replaced by the seed data.
const VERSION = 1;

// Keep this line exactly: tests run against a separate file, data.test.db,
// which Bolt names in BOLT_DATABASE_FILE. Without it they would change data.db.
export const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");

const { user_version } = db.prepare("PRAGMA user_version").get() as {
  user_version: number;
};
if (user_version !== VERSION) {
  db.exec("PRAGMA foreign_keys = OFF");
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[];
  for (const { name } of tables) db.exec(`DROP TABLE IF EXISTS "${name}"`);
  db.exec(SCHEMA);
  seedDemoData(db);
  db.exec(`PRAGMA user_version = ${VERSION}`);
}
db.exec("PRAGMA foreign_keys = ON");
