import "server-only";
import { requireAuth } from "@/lib/auth";
import { db } from "@/db";
import {
  payments,
  cheques,
  customReminders,
  type Payment,
  type Cheque,
  type Plan,
  type CustomReminder,
} from "@/db/schema";
import { asc, between, eq, ne, notInArray } from "drizzle-orm";
import {
  todayISO,
  todayJalali,
  jMonthRange,
  addDaysISO,
  daysUntil,
} from "./jalali";

export type PaymentWithPlan = Payment & { plan: Plan };

/** paid | partial | pending | overdue — overdue derived from due date */
export function paymentDerivedStatus(
  p: Payment,
  today: string = todayISO(),
): "paid" | "partial" | "pending" | "overdue" {
  if (p.status === "paid") return "paid";
  if (p.dueDate < today) return "overdue";
  return p.status;
}

/** cheque still needs cash if pending or deposited */
export function chequeIsOpen(c: Cheque): boolean {
  return c.status === "pending" || c.status === "deposited";
}

export function chequeIsOverdue(c: Cheque, today: string = todayISO()): boolean {
  return chequeIsOpen(c) && c.dueDate < today;
}

/** One block of the month-composition chart. */
export type MonthSlice = {
  key: string;
  label: string;
  kind: "plan" | "annual_fee" | "cheque";
  amount: number; // total obligation this month
  openAmount: number; // unpaid remainder
  href: string;
};

export async function getDashboardData() {
  await requireAuth();
  const today = todayISO();
  const { jy, jm } = todayJalali();
  const { start, end } = jMonthRange(jy, jm);

  const [monthPayments, monthCheques, allOpenPayments, allCheques, reminders] =
    await Promise.all([
      db.query.payments.findMany({
        where: between(payments.dueDate, start, end),
        with: { plan: true },
        orderBy: asc(payments.dueDate),
      }),
      db.query.cheques.findMany({
        where: between(cheques.dueDate, start, end),
        orderBy: asc(cheques.dueDate),
      }),
      db.query.payments.findMany({
        where: ne(payments.status, "paid"),
        with: { plan: true },
        orderBy: asc(payments.dueDate),
      }),
      db.query.cheques.findMany({
        where: notInArray(cheques.status, ["paid", "cancelled"]),
        orderBy: asc(cheques.dueDate),
      }),
      db.query.customReminders.findMany({
        where: eq(customReminders.done, false),
        orderBy: asc(customReminders.dueDate),
      }),
    ]);

  const remaining = (p: Payment) => p.amount - p.paidAmount;

  const installmentsDueThisMonth = monthPayments.filter(
    (p) => p.status !== "paid",
  );
  const chequesDueThisMonth = monthCheques.filter(chequeIsOpen);

  const overduePayments = allOpenPayments.filter((p) => p.dueDate < today);
  // bounced cheques are overdue obligations until resolved
  const overdueCheques = allCheques.filter(
    (c) => chequeIsOverdue(c, today) || c.status === "bounced",
  );

  const in7 = addDaysISO(today, 7);
  const in30 = addDaysISO(today, 30);
  const upcoming = (endDate: string) => ({
    payments: allOpenPayments.filter(
      (p) => p.dueDate >= today && p.dueDate <= endDate,
    ),
    cheques: allCheques.filter(
      (c) => chequeIsOpen(c) && c.dueDate >= today && c.dueDate <= endDate,
    ),
  });

  // cash needed by end of this Jalali month: everything unpaid due on or before month end
  const cashNeeded =
    allOpenPayments
      .filter((p) => p.dueDate <= end)
      .reduce((s, p) => s + remaining(p), 0) +
    allCheques
      .filter(
        (c) =>
          (chequeIsOpen(c) || c.status === "bounced") && c.dueDate <= end,
      )
      .reduce((s, c) => s + c.amount, 0);

  // month composition: installments grouped by plan, cheques as own blocks
  const sliceMap = new Map<string, MonthSlice>();
  for (const p of monthPayments) {
    const key = p.isAnnualFee ? `af-${p.planId}` : `plan-${p.planId}`;
    const slice = sliceMap.get(key) ?? {
      key,
      label: p.isAnnualFee ? `کارمزد «${p.plan.title}»` : p.plan.title,
      kind: p.isAnnualFee ? ("annual_fee" as const) : ("plan" as const),
      amount: 0,
      openAmount: 0,
      href: `/plans/${p.planId}`,
    };
    slice.amount += p.amount;
    slice.openAmount += p.amount - p.paidAmount;
    sliceMap.set(key, slice);
  }
  for (const c of monthCheques) {
    if (c.status === "cancelled") continue;
    sliceMap.set(`ch-${c.id}`, {
      key: `ch-${c.id}`,
      label: `چک ${c.chequeNumber} — ${c.bankName}`,
      kind: "cheque",
      amount: c.amount,
      openAmount: chequeIsOpen(c) || c.status === "bounced" ? c.amount : 0,
      href: "/cheques",
    });
  }
  const monthBreakdown = [...sliceMap.values()].sort(
    (a, b) => b.amount - a.amount,
  );

  return {
    today,
    jToday: todayJalali(),
    monthRange: { start, end },
    monthBreakdown,
    totals: {
      installmentsThisMonth: installmentsDueThisMonth.reduce(
        (s, p) => s + remaining(p),
        0,
      ),
      installmentsThisMonthCount: installmentsDueThisMonth.length,
      chequesThisMonth: chequesDueThisMonth.reduce((s, c) => s + c.amount, 0),
      chequesThisMonthCount: chequesDueThisMonth.length,
      overdueAmount:
        overduePayments.reduce((s, p) => s + remaining(p), 0) +
        overdueCheques.reduce((s, c) => s + c.amount, 0),
      overdueCount: overduePayments.length + overdueCheques.length,
      cashNeeded,
    },
    upcoming7: upcoming(in7),
    upcoming30: upcoming(in30),
    overduePayments,
    overdueCheques,
    bouncedCheques: allCheques.filter((c) => c.status === "bounced"),
    reminders,
  };
}

export type CalendarItem =
  | { kind: "payment"; payment: PaymentWithPlan }
  | { kind: "cheque"; cheque: Cheque }
  | { kind: "reminder"; reminder: CustomReminder };

export async function getMonthItems(jy: number, jm: number) {
  await requireAuth();
  const { start, end } = jMonthRange(jy, jm);
  const [monthPayments, monthCheques, monthReminders] = await Promise.all([
    db.query.payments.findMany({
      where: between(payments.dueDate, start, end),
      with: { plan: true },
      orderBy: asc(payments.dueDate),
    }),
    db.query.cheques.findMany({
      where: between(cheques.dueDate, start, end),
      orderBy: asc(cheques.dueDate),
    }),
    db.query.customReminders.findMany({
      where: between(customReminders.dueDate, start, end),
      orderBy: asc(customReminders.dueDate),
    }),
  ]);

  const byDay = new Map<string, CalendarItem[]>();
  const push = (iso: string, item: CalendarItem) => {
    const list = byDay.get(iso) ?? [];
    list.push(item);
    byDay.set(iso, list);
  };
  for (const p of monthPayments) push(p.dueDate, { kind: "payment", payment: p });
  for (const c of monthCheques) push(c.dueDate, { kind: "cheque", cheque: c });
  for (const r of monthReminders)
    push(r.dueDate, { kind: "reminder", reminder: r });

  return byDay;
}

export async function getPlans() {
  await requireAuth();
  return db.query.plans.findMany({
    with: { payments: { orderBy: asc(payments.dueDate) } },
    orderBy: (t, { desc }) => desc(t.createdAt),
  });
}

export async function getPlan(id: number) {
  await requireAuth();
  return db.query.plans.findFirst({
    where: (t, { eq: e }) => e(t.id, id),
    with: {
      payments: {
        orderBy: [asc(payments.dueDate), asc(payments.seq)],
        with: { chequeLinks: { with: { cheque: true } } },
      },
    },
  });
}

export async function getCheques() {
  await requireAuth();
  return db.query.cheques.findMany({
    with: {
      chequeLinks: {
        with: { payment: { with: { plan: true } } },
      },
    },
    orderBy: asc(cheques.dueDate),
  });
}

export async function getOpenPayments() {
  await requireAuth();
  return queryOpenPayments();
}

function queryOpenPayments() {
  return db.query.payments.findMany({
    where: ne(payments.status, "paid"),
    with: { plan: true },
    orderBy: asc(payments.dueDate),
  });
}

export async function getCustomReminders() {
  await requireAuth();
  return db.query.customReminders.findMany({
    orderBy: [asc(customReminders.done), asc(customReminders.dueDate)],
  });
}

export type FeedItem = {
  kind: "payment" | "cheque" | "annual_fee" | "custom" | "bounced";
  title: string;
  dueDate: string;
  amount: number | null;
  days: number; // negative = overdue
  href: string;
};

/** Reminder feed: overdue + due within 7 days + bounced cheque follow-ups. */
export async function getReminderFeed(): Promise<FeedItem[]> {
  await requireAuth();
  return buildReminderFeed();
}

/**
 * Same feed without the auth check, for server-side jobs (daily push digest)
 * that run outside a request. Never expose this directly to a route.
 */
export async function buildReminderFeed(today: string = todayISO()): Promise<FeedItem[]> {
  const horizon = addDaysISO(today, 7);

  const [openPayments, openCheques, reminders] = await Promise.all([
    queryOpenPayments(),
    db.query.cheques.findMany({
      where: notInArray(cheques.status, ["paid", "cancelled"]),
      orderBy: asc(cheques.dueDate),
    }),
    db.query.customReminders.findMany({
      where: eq(customReminders.done, false),
      orderBy: asc(customReminders.dueDate),
    }),
  ]);

  const feed: FeedItem[] = [];

  for (const p of openPayments) {
    if (p.dueDate <= horizon) {
      feed.push({
        kind: p.isAnnualFee ? "annual_fee" : "payment",
        title: p.isAnnualFee
          ? `کارمزد سالانه «${p.plan.title}»`
          : `قسط ${p.seq} از ${p.plan.installmentCount} «${p.plan.title}»`,
        dueDate: p.dueDate,
        amount: p.amount - p.paidAmount,
        days: daysUntil(p.dueDate, today),
        href: `/plans/${p.planId}`,
      });
    }
  }

  for (const c of openCheques) {
    if (c.status === "bounced") {
      feed.push({
        kind: "bounced",
        title: `پیگیری چک برگشتی ${c.chequeNumber} — بانک ${c.bankName}`,
        dueDate: c.dueDate,
        amount: c.amount,
        days: daysUntil(c.dueDate, today),
        href: "/cheques",
      });
    } else if (c.dueDate <= horizon) {
      feed.push({
        kind: "cheque",
        title: `چک ${c.chequeNumber} در وجه ${c.payee} — بانک ${c.bankName}`,
        dueDate: c.dueDate,
        amount: c.amount,
        days: daysUntil(c.dueDate, today),
        href: "/cheques",
      });
    }
  }

  for (const r of reminders) {
    if (r.dueDate <= horizon) {
      feed.push({
        kind: "custom",
        title: r.title,
        dueDate: r.dueDate,
        amount: null,
        days: daysUntil(r.dueDate, today),
        href: "/reminders",
      });
    }
  }

  return feed.sort((a, b) => a.days - b.days);
}
