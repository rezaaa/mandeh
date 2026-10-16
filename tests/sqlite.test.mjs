import assert from "node:assert/strict";
import { test } from "node:test";
import { resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";
import * as schema from "../db/schema.ts";

const { payments, plans } = schema;

test("SQLite migration supports app writes, relations, and atomic plan edits", async () => {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  try {
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: resolve("drizzle/sqlite") });

    const [plan] = await db.insert(plans).values({
      title: "original",
      installmentCount: 1,
      installmentAmount: 100,
      startJYear: 1405,
      startJMonth: 1,
      dueDay: 1,
    }).returning();
    assert.equal(typeof plan.id, "number");
    await db.insert(payments).values({ planId: plan.id, seq: 1, dueDate: "2026-04-01", amount: 100 });
    assert.equal((await db.query.plans.findFirst({ where: eq(plans.id, plan.id), with: { payments: true } })).payments.length, 1);

    assert.throws(() => db.transaction((tx) => {
      tx.update(plans).set({ title: "should roll back" }).where(eq(plans.id, plan.id)).run();
      throw new Error("rollback");
    }), /rollback/);
    assert.equal(sqlite.prepare("SELECT title FROM plans WHERE id = ?").get(plan.id).title, "original");

    db.transaction((tx) => {
      tx.update(plans).set({ title: "updated" }).where(eq(plans.id, plan.id)).run();
      tx.update(payments).set({ amount: 125 }).where(eq(payments.planId, plan.id)).run();
    });
    assert.deepEqual(sqlite.prepare("SELECT title FROM plans WHERE id = ?").get(plan.id), { title: "updated" });
    assert.deepEqual(sqlite.prepare("SELECT amount FROM payments WHERE plan_id = ?").get(plan.id), { amount: 125 });
  } finally {
    sqlite.close();
  }
});
