import { chmodSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

const databasePath = resolve(process.env.SQLITE_PATH ?? "./data/installments.sqlite");
mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
const sqlite = new Database(databasePath);
try {
  chmodSync(databasePath, 0o600);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  migrate(drizzle(sqlite), { migrationsFolder: resolve("./drizzle/sqlite") });
  if (sqlite.pragma("integrity_check", { simple: true }) !== "ok") {
    throw new Error("SQLite integrity check failed");
  }
} finally {
  sqlite.close();
}
