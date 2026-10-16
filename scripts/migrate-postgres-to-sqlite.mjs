import "dotenv/config";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import postgres from "postgres";

const sourceUrl = process.env.POSTGRES_SOURCE_URL ?? process.env.DATABASE_URL;
if (!sourceUrl) throw new Error("Set POSTGRES_SOURCE_URL (or the old DATABASE_URL) to read PostgreSQL.");

const destination = resolve(process.env.SQLITE_PATH ?? "./data/installments.sqlite");
if (existsSync(destination)) throw new Error(`SQLite destination already exists: ${destination}`);
mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
const staging = `${destination}.import-${process.pid}`;
if (existsSync(staging)) throw new Error(`Staging file already exists: ${staging}`);

const tables = [
  {
    name: "plans",
    columns: ["id", "title", "principal", "interest_rate", "installment_count", "installment_amount", "start_j_year", "start_j_month", "due_day", "first_installment_at_start", "annual_fee", "annual_fee_j_month", "late_fee", "notes", "created_at"],
    bool: ["first_installment_at_start"],
    timestamp: ["created_at"],
  },
  {
    name: "payments",
    columns: ["id", "plan_id", "seq", "due_date", "amount", "paid_amount", "status", "is_annual_fee", "paid_at", "notes"],
    bool: ["is_annual_fee"],
    timestamp: ["paid_at"],
    date: ["due_date"],
  },
  {
    name: "cheques",
    columns: ["id", "cheque_number", "amount", "bank_name", "payee", "due_date", "status", "notes", "created_at"],
    date: ["due_date"],
    timestamp: ["created_at"],
  },
  {
    name: "cheque_links",
    columns: ["id", "cheque_id", "payment_id"],
  },
  {
    name: "custom_reminders",
    columns: ["id", "title", "due_date", "note", "done", "created_at"],
    bool: ["done"],
    date: ["due_date"],
    timestamp: ["created_at"],
  },
];

function normalize(value, column, table) {
  if (value === null) return null;
  if (table.bool?.includes(column)) return value ? 1 : 0;
  if (table.timestamp?.includes(column)) return new Date(value).getTime();
  if (table.date?.includes(column)) return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  if (typeof value === "bigint" || (typeof value === "string" && /^-?\d+$/.test(value) && !["cheque_number", "title", "notes", "note", "bank_name", "payee", "status"].includes(column))) {
    const number = Number(value);
    if (!Number.isSafeInteger(number)) throw new Error(`Unsafe integer in ${table.name}.${column}`);
    return number;
  }
  return value;
}

const source = postgres(sourceUrl, { max: 1 });
let sqlite;
try {
  const sourceRows = await source.begin(async (tx) => {
    await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`;
    const result = {};
    for (const table of tables) {
      // Table names are fixed above; values always use prepared SQLite statements.
      result[table.name] = await tx.unsafe(`SELECT * FROM ${table.name} ORDER BY id`);
    }
    return result;
  });

  sqlite = new Database(staging);
  chmodSync(staging, 0o600);
  sqlite.pragma("foreign_keys = ON");
  migrate(drizzle(sqlite), { migrationsFolder: resolve("./drizzle/sqlite") });

  sqlite.transaction(() => {
    for (const table of tables) {
      const columns = table.columns.map((column) => `"${column}"`).join(", ");
      const placeholders = table.columns.map(() => "?").join(", ");
      const insert = sqlite.prepare(`INSERT INTO "${table.name}" (${columns}) VALUES (${placeholders})`);
      for (const row of sourceRows[table.name]) {
        insert.run(...table.columns.map((column) => normalize(row[column], column, table)));
      }
    }
  })();

  for (const table of tables) {
    const actual = sqlite.prepare(`SELECT ${table.columns.map((column) => `"${column}"`).join(", ")} FROM "${table.name}" ORDER BY id`).all();
    const expected = sourceRows[table.name].map((row) => Object.fromEntries(table.columns.map((column) => [column, normalize(row[column], column, table)])));
    assert.deepEqual(actual, expected, `Data mismatch in ${table.name}`);
    console.log(`${table.name}: ${actual.length} rows verified`);
  }
  assert.deepEqual(sqlite.pragma("foreign_key_check"), [], "Foreign key check failed");
  assert.equal(sqlite.pragma("integrity_check", { simple: true }), "ok", "SQLite integrity check failed");
  sqlite.close();
  sqlite = undefined;
  renameSync(staging, destination);
  console.log(`SQLite database ready: ${destination}`);
} finally {
  sqlite?.close();
  await source.end();
}
