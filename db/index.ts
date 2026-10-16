import "server-only";
import { chmodSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { sqlite?: Database.Database };
const databasePath = process.env.SQLITE_PATH ?? join(process.cwd(), "data", "installments.sqlite");

function openDatabase() {
  mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
  const client = new Database(databasePath);
  chmodSync(databasePath, 0o600);
  client.pragma("journal_mode = WAL");
  client.pragma("foreign_keys = ON");
  client.pragma("busy_timeout = 5000");
  return client;
}

const client = globalForDb.sqlite ?? openDatabase();
if (process.env.NODE_ENV !== "production") globalForDb.sqlite = client;

export const db = drizzle(client, { schema });
