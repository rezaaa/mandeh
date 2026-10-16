import { relations, sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const plans = sqliteTable("plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  // Amounts are stored in Toman and must stay within JavaScript's safe integer range.
  principal: integer("principal").notNull().default(0),
  interestRate: integer("interest_rate").notNull().default(0),
  installmentCount: integer("installment_count").notNull(),
  installmentAmount: integer("installment_amount").notNull(),
  startJYear: integer("start_j_year").notNull(),
  startJMonth: integer("start_j_month").notNull(),
  dueDay: integer("due_day").notNull(),
  firstInstallmentAtStart: integer("first_installment_at_start", { mode: "boolean" }).notNull().default(false),
  annualFee: integer("annual_fee").notNull().default(0),
  annualFeeJMonth: integer("annual_fee_j_month"),
  lateFee: integer("late_fee").notNull().default(0),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  planId: integer("plan_id").notNull().references(() => plans.id, { onDelete: "cascade" }),
  seq: integer("seq").notNull(),
  dueDate: text("due_date").notNull(), // Gregorian ISO date
  amount: integer("amount").notNull(),
  paidAmount: integer("paid_amount").notNull().default(0),
  status: text("status", { enum: ["pending", "partial", "paid"] }).notNull().default("pending"),
  isAnnualFee: integer("is_annual_fee", { mode: "boolean" }).notNull().default(false),
  paidAt: integer("paid_at", { mode: "timestamp_ms" }),
  notes: text("notes"),
});

export const cheques = sqliteTable("cheques", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chequeNumber: text("cheque_number").notNull(),
  amount: integer("amount").notNull(),
  bankName: text("bank_name").notNull(),
  payee: text("payee").notNull(),
  dueDate: text("due_date").notNull(),
  status: text("status", { enum: ["pending", "deposited", "paid", "bounced", "cancelled"] }).notNull().default("pending"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const chequeLinks = sqliteTable("cheque_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chequeId: integer("cheque_id").notNull().references(() => cheques.id, { onDelete: "cascade" }),
  paymentId: integer("payment_id").notNull().references(() => payments.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("cheque_payment_unique").on(t.chequeId, t.paymentId)]);

export const customReminders = sqliteTable("custom_reminders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  dueDate: text("due_date").notNull(),
  note: text("note"),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const pushSubscriptions = sqliteTable("push_subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
  lastSentAt: integer("last_sent_at", { mode: "timestamp_ms" }),
  lastError: text("last_error"),
}, (t) => [uniqueIndex("push_subscriptions_endpoint_unique").on(t.endpoint)]);

export const ASSET_KINDS = ["gold", "btc", "usdt"] as const;
export const GOLD_FORMS = [
  "melted",
  "jewelry",
  "coin_emami",
  "coin_bahar",
  "coin_nim",
  "coin_rob",
  "coin_gerami",
] as const;

/** A holding: gold (melted / jewelry / coins), Bitcoin or Tether. */
export const assets = sqliteTable("assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind", { enum: ASSET_KINDS }).notNull(),
  goldForm: text("gold_form", { enum: GOLD_FORMS }),
  title: text("title").notNull(),
  // grams for melted/jewelry, piece count for coins, coin amount for BTC/USDT
  quantity: real("quantity").notNull(),
  // gold purity for melted/jewelry (18, 21, 24 ...); null for coins and crypto
  karat: integer("karat"),
  // Optional total cost in Toman, for profit/loss
  purchasePrice: integer("purchase_price"),
  purchaseDate: text("purchase_date"), // Gregorian ISO date
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const PRICE_SYMBOLS = [
  "gold18",
  "coin_emami",
  "coin_bahar",
  "coin_nim",
  "coin_rob",
  "coin_gerami",
  "btc",
  "usdt",
] as const;

/** One Toman price per symbol per Tehran day; feeds the asset charts. */
export const priceSnapshots = sqliteTable("price_snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  symbol: text("symbol", { enum: PRICE_SYMBOLS }).notNull(),
  date: text("date").notNull(), // Gregorian ISO date (Tehran)
  price: integer("price").notNull(),
  source: text("source").notNull(),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
}, (t) => [uniqueIndex("price_snapshots_symbol_date_unique").on(t.symbol, t.date)]);

/** Small key/value store for server-side state (e.g. last daily push date). */
export const appState = sqliteTable("app_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(sql`(unixepoch() * 1000)`),
});

export const plansRelations = relations(plans, ({ many }) => ({ payments: many(payments) }));
export const paymentsRelations = relations(payments, ({ one, many }) => ({
  plan: one(plans, { fields: [payments.planId], references: [plans.id] }),
  chequeLinks: many(chequeLinks),
}));
export const chequesRelations = relations(cheques, ({ many }) => ({ chequeLinks: many(chequeLinks) }));
export const chequeLinksRelations = relations(chequeLinks, ({ one }) => ({
  cheque: one(cheques, { fields: [chequeLinks.chequeId], references: [cheques.id] }),
  payment: one(payments, { fields: [chequeLinks.paymentId], references: [payments.id] }),
}));

export type Plan = typeof plans.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Cheque = typeof cheques.$inferSelect;
export type ChequeLink = typeof chequeLinks.$inferSelect;
export type CustomReminder = typeof customReminders.$inferSelect;
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
export type Asset = typeof assets.$inferSelect;
export type PriceSnapshot = typeof priceSnapshots.$inferSelect;
export type AssetKind = (typeof ASSET_KINDS)[number];
export type GoldForm = (typeof GOLD_FORMS)[number];
export type PriceSymbol = (typeof PRICE_SYMBOLS)[number];
