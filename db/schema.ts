import {
  pgTable,
  pgEnum,
  serial,
  text,
  integer,
  bigint,
  date,
  timestamp,
  boolean,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const paymentStatus = pgEnum("payment_status", [
  "pending",
  "partial",
  "paid",
]);

export const chequeStatus = pgEnum("cheque_status", [
  "pending",
  "deposited",
  "paid",
  "bounced",
  "cancelled",
]);

export const plans = pgTable("plans", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  // amounts stored in Toman
  principal: bigint("principal", { mode: "number" }).notNull().default(0),
  interestRate: integer("interest_rate").notNull().default(0), // percent, annual
  installmentCount: integer("installment_count").notNull(),
  installmentAmount: bigint("installment_amount", { mode: "number" }).notNull(),
  // schedule anchor in Jalali; dueDay 31 means "end of month" (clamped to 29/30/31)
  startJYear: integer("start_j_year").notNull(),
  startJMonth: integer("start_j_month").notNull(),
  dueDay: integer("due_day").notNull(),
  firstInstallmentAtStart: boolean("first_installment_at_start").notNull().default(false),
  annualFee: bigint("annual_fee", { mode: "number" }).notNull().default(0),
  annualFeeJMonth: integer("annual_fee_j_month"), // Jalali month 1-12, null = no annual fee
  lateFee: bigint("late_fee", { mode: "number" }).notNull().default(0), // per overdue installment
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id")
    .notNull()
    .references(() => plans.id, { onDelete: "cascade" }),
  seq: integer("seq").notNull(),
  dueDate: date("due_date").notNull(), // Gregorian ISO, source of truth
  amount: bigint("amount", { mode: "number" }).notNull(),
  paidAmount: bigint("paid_amount", { mode: "number" }).notNull().default(0),
  status: paymentStatus("status").notNull().default("pending"),
  isAnnualFee: boolean("is_annual_fee").notNull().default(false),
  paidAt: timestamp("paid_at"),
  notes: text("notes"),
});

export const cheques = pgTable("cheques", {
  id: serial("id").primaryKey(),
  chequeNumber: text("cheque_number").notNull(),
  amount: bigint("amount", { mode: "number" }).notNull(),
  bankName: text("bank_name").notNull(),
  payee: text("payee").notNull(), // account holder / recipient
  dueDate: date("due_date").notNull(),
  status: chequeStatus("status").notNull().default("pending"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// a cheque can cover one payment, many payments, or none (standalone)
export const chequeLinks = pgTable(
  "cheque_links",
  {
    id: serial("id").primaryKey(),
    chequeId: integer("cheque_id")
      .notNull()
      .references(() => cheques.id, { onDelete: "cascade" }),
    paymentId: integer("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("cheque_payment_unique").on(t.chequeId, t.paymentId)],
);

export const customReminders = pgTable("custom_reminders", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  dueDate: date("due_date").notNull(),
  note: text("note"),
  done: boolean("done").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const plansRelations = relations(plans, ({ many }) => ({
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one, many }) => ({
  plan: one(plans, { fields: [payments.planId], references: [plans.id] }),
  chequeLinks: many(chequeLinks),
}));

export const chequesRelations = relations(cheques, ({ many }) => ({
  chequeLinks: many(chequeLinks),
}));

export const chequeLinksRelations = relations(chequeLinks, ({ one }) => ({
  cheque: one(cheques, {
    fields: [chequeLinks.chequeId],
    references: [cheques.id],
  }),
  payment: one(payments, {
    fields: [chequeLinks.paymentId],
    references: [payments.id],
  }),
}));

export type Plan = typeof plans.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Cheque = typeof cheques.$inferSelect;
export type ChequeLink = typeof chequeLinks.$inferSelect;
export type CustomReminder = typeof customReminders.$inferSelect;
