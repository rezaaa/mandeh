"use server";

import { db } from "@/db";
import { plans, payments } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { addJMonths, clampDay, jalaliToISO } from "@/lib/jalali";
import { parseMoney } from "@/lib/format";

function revalidateAll() {
  revalidatePath("/", "layout");
}

type CalculationMode = "payment" | "rate";
type ScheduleAmountMode = CalculationMode | "submitted";

function parseCalculationMode(value: FormDataEntryValue | null): CalculationMode {
  return value === "rate" ? "rate" : "payment";
}

function buildInstallmentAmounts(
  principal: number,
  paymentCount: number,
  fallbackInstallmentAmount: number,
  interestRate: number,
  calculationMode: ScheduleAmountMode,
) {
  if (
    (calculationMode === "rate" || calculationMode === "submitted") &&
    fallbackInstallmentAmount > 0
  ) {
    return Array.from({ length: paymentCount }, () => fallbackInstallmentAmount);
  }

  if (principal <= 0) {
    return Array.from({ length: paymentCount }, () => fallbackInstallmentAmount);
  }

  if (interestRate > 0) {
    const monthlyRate = interestRate / 100 / 12;
    const growth = Math.pow(1 + monthlyRate, paymentCount);
    const monthlyInstallment = Math.round(
      (principal * monthlyRate * growth) / (growth - 1),
    );
    return Array.from({ length: paymentCount }, () => monthlyInstallment);
  }

  const base = Math.floor(principal / paymentCount);
  const remainder = principal - base * paymentCount;
  return Array.from({ length: paymentCount }, (_, i) => base + (i < remainder ? 1 : 0));
}

function calculateInterestRate(
  principal: number,
  paymentCount: number,
  installmentAmount: number,
) {
  if (principal <= 0 || paymentCount <= 0 || installmentAmount <= 0) {
    return 0;
  }
  if (installmentAmount <= principal / paymentCount) return 0;

  let low = 0;
  let high = 1;

  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    const growth = Math.pow(1 + mid, paymentCount);
    const payment = (principal * mid * growth) / (growth - 1);
    if (payment < installmentAmount) low = mid;
    else high = mid;
  }

  return Math.round(high * 12 * 100);
}

function getRemainingPrincipalBeforeMonth(
  principal: number,
  installments: { amount: number; monthOffset: number }[],
  interestRate: number,
  feeMonthOffset: number,
) {
  const paidInstallments = installments.filter(
    (installment) => installment.monthOffset < feeMonthOffset,
  );

  if (principal <= 0) {
    return installments
      .filter((installment) => installment.monthOffset >= feeMonthOffset)
      .reduce((sum, installment) => sum + installment.amount, 0);
  }

  let remaining = principal;
  const monthlyRate = interestRate > 0 ? interestRate / 100 / 12 : 0;

  for (const installment of paidInstallments) {
    remaining =
      monthlyRate > 0
        ? remaining * (1 + monthlyRate) - installment.amount
        : remaining - installment.amount;
  }

  return Math.max(0, Math.round(remaining));
}

function buildMonthlySlots({
  totalMonths,
  startJYear,
  startJMonth,
  firstInstallmentAtStart,
  annualFee,
  annualFeeJMonth,
}: {
  totalMonths: number;
  startJYear: number;
  startJMonth: number;
  firstInstallmentAtStart: boolean;
  annualFee: number;
  annualFeeJMonth: number | null;
}) {
  const slots: { monthOffset: number; isAnnualFee: boolean; isFirstInstallment: boolean }[] = [];
  let monthOffset = 0;

  while (slots.length < totalMonths) {
    const { jm } = addJMonths(startJYear, startJMonth, monthOffset);
    const isAnnualFee = annualFee > 0 && annualFeeJMonth === jm;
    const isFirstInstallment = firstInstallmentAtStart && monthOffset === 0 && !isAnnualFee;

    if (monthOffset > 0 || isAnnualFee || isFirstInstallment) {
      slots.push({ monthOffset, isAnnualFee, isFirstInstallment });
    }

    monthOffset++;
  }

  return slots;
}

function buildScheduleRows({
  planId,
  principal,
  totalMonths,
  fallbackInstallmentAmount,
  interestRate,
  calculationMode,
  startJYear,
  startJMonth,
  dueDay,
  firstInstallmentAtStart,
  annualFee,
  annualFeeJMonth,
}: {
  planId: number;
  principal: number;
  totalMonths: number;
  fallbackInstallmentAmount: number;
  interestRate: number;
  calculationMode: ScheduleAmountMode;
  startJYear: number;
  startJMonth: number;
  dueDay: number;
  firstInstallmentAtStart: boolean;
  annualFee: number;
  annualFeeJMonth: number | null;
}) {
  const slots = buildMonthlySlots({
    totalMonths,
    startJYear,
    startJMonth,
    firstInstallmentAtStart,
    annualFee,
    annualFeeJMonth,
  });
  const paymentCount = slots.filter((slot) => !slot.isAnnualFee).length;
  const installmentAmounts = buildInstallmentAmounts(
    principal,
    paymentCount,
    fallbackInstallmentAmount,
    interestRate,
    calculationMode,
  );

  const rows: (typeof payments.$inferInsert)[] = [];
  const scheduledInstallments: { amount: number; monthOffset: number }[] = [];
  let feeSeq = 1;

  for (const slot of slots) {
    const { jy, jm } = addJMonths(startJYear, startJMonth, slot.monthOffset);

    if (slot.isAnnualFee) {
      const remaining = getRemainingPrincipalBeforeMonth(
        principal,
        scheduledInstallments,
        interestRate,
        slot.monthOffset,
      );
      const feeAmount = Math.round((remaining * annualFee) / 100);
      if (feeAmount <= 0) continue;
      rows.push({
        planId,
        seq: feeSeq++,
        dueDate: jalaliToISO(jy, jm, clampDay(jy, jm, dueDay)),
        amount: feeAmount,
        isAnnualFee: true,
        notes: `٪${annualFee} از مانده ${remaining.toLocaleString("fa-IR")} تومان`,
      });
      continue;
    }

    const amount = installmentAmounts[scheduledInstallments.length];
    scheduledInstallments.push({ amount, monthOffset: slot.monthOffset });
    rows.push({
      planId,
      seq: scheduledInstallments.length,
      dueDate: jalaliToISO(
        jy,
        jm,
        slot.isFirstInstallment ? 1 : clampDay(jy, jm, dueDay),
      ),
      amount,
      notes: slot.isFirstInstallment ? "قسط اول ابتدای دوره" : undefined,
    });
  }

  return {
    installmentAmount: installmentAmounts[0] ?? fallbackInstallmentAmount,
    rows,
  };
}

export async function createPlan(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  // numeric fields may arrive with Persian digits; parseMoney normalizes
  const installmentCount = parseMoney(String(formData.get("installmentCount") ?? ""));
  const fallbackInstallmentAmount = parseMoney(String(formData.get("installmentAmount") ?? ""));
  const principal = parseMoney(String(formData.get("principal") ?? ""));
  const calculationMode = parseCalculationMode(formData.get("calculationMode"));
  const submittedInterestRate = parseMoney(String(formData.get("interestRate") ?? ""));
  const startJYear = Number(formData.get("startJYear"));
  const startJMonth = Number(formData.get("startJMonth"));
  const dueDay = Number(formData.get("dueDay"));
  const firstInstallmentAtStart = formData.get("firstInstallmentAtStart") === "1";
  const annualFee = parseMoney(String(formData.get("annualFee") ?? ""));
  const annualFeeJMonthRaw = Number(formData.get("annualFeeJMonth") ?? 0);
  const lateFee = parseMoney(String(formData.get("lateFee") ?? ""));
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!title) return { error: "عنوان الزامی است" };
  if (!installmentCount || installmentCount < 1 || installmentCount > 480)
    return { error: "تعداد اقساط نامعتبر است" };
  if (!principal && !fallbackInstallmentAmount) return { error: "اصل مبلغ وام یا مبلغ قسط الزامی است" };
  if (annualFee < 0 || annualFee > 100) return { error: "درصد کارمزد سالانه نامعتبر است" };
  if (!startJYear || !startJMonth || !dueDay)
    return { error: "تاریخ شروع نامعتبر است" };

  const annualFeeJMonth = annualFee > 0 && annualFeeJMonthRaw ? annualFeeJMonthRaw : null;
  const paymentCount = buildMonthlySlots({
    totalMonths: installmentCount,
    startJYear,
    startJMonth,
    firstInstallmentAtStart,
    annualFee,
    annualFeeJMonth,
  }).filter((slot) => !slot.isAnnualFee).length;
  if (paymentCount < 1) return { error: "برنامه وام باید حداقل یک قسط عادی داشته باشد" };
  const interestRate =
    calculationMode === "rate"
      ? calculateInterestRate(principal, paymentCount, fallbackInstallmentAmount)
      : submittedInterestRate;
  if (interestRate < 0 || interestRate > 100) return { error: "نرخ سود سالانه نامعتبر است" };
  const { installmentAmount } = buildScheduleRows({
    planId: 0,
    principal,
    totalMonths: installmentCount,
    fallbackInstallmentAmount,
    interestRate,
    calculationMode,
    startJYear,
    startJMonth,
    dueDay,
    firstInstallmentAtStart,
    annualFee,
    annualFeeJMonth,
  });

  const [plan] = await db
    .insert(plans)
    .values({
      title,
      principal,
      interestRate,
      installmentCount,
      installmentAmount,
      startJYear,
      startJMonth,
      dueDay,
      firstInstallmentAtStart,
      annualFee,
      annualFeeJMonth,
      lateFee,
      notes,
    })
    .returning();

  const { rows } = buildScheduleRows({
    planId: plan.id,
    principal,
    totalMonths: installmentCount,
    fallbackInstallmentAmount,
    interestRate,
    calculationMode,
    startJYear,
    startJMonth,
    dueDay,
    firstInstallmentAtStart,
    annualFee,
    annualFeeJMonth,
  });
  await db.insert(payments).values(rows);
  revalidateAll();
  return { ok: true, id: plan.id };
}

export async function updatePlanTerms(planId: number, formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const installmentCount = parseMoney(String(formData.get("installmentCount") ?? ""));
  const fallbackInstallmentAmount = parseMoney(String(formData.get("installmentAmount") ?? ""));
  const principal = parseMoney(String(formData.get("principal") ?? ""));
  const calculationMode = parseCalculationMode(formData.get("calculationMode"));
  const submittedInterestRate = parseMoney(String(formData.get("interestRate") ?? ""));
  const startJYear = Number(formData.get("startJYear"));
  const startJMonth = Number(formData.get("startJMonth"));
  const dueDay = Number(formData.get("dueDay"));
  const firstInstallmentAtStart = formData.get("firstInstallmentAtStart") === "1";
  const annualFee = parseMoney(String(formData.get("annualFee") ?? ""));
  const annualFeeJMonthRaw = Number(formData.get("annualFeeJMonth") ?? 0);
  const lateFee = parseMoney(String(formData.get("lateFee") ?? ""));
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!title) return { error: "عنوان الزامی است" };
  if (!installmentCount || installmentCount < 1 || installmentCount > 480)
    return { error: "تعداد اقساط نامعتبر است" };
  if (!principal && !fallbackInstallmentAmount) return { error: "اصل مبلغ وام یا مبلغ قسط الزامی است" };
  if (annualFee < 0 || annualFee > 100) return { error: "درصد کارمزد سالانه نامعتبر است" };
  if (!startJYear || !startJMonth || !dueDay)
    return { error: "تاریخ شروع نامعتبر است" };

  const plan = await db.query.plans.findFirst({
    where: eq(plans.id, planId),
    with: {
      payments: {
        orderBy: [asc(payments.dueDate), asc(payments.seq)],
        with: { chequeLinks: true },
      },
    },
  });
  if (!plan) return { error: "طرح پیدا نشد" };

  const annualFeeJMonth = annualFee > 0 && annualFeeJMonthRaw ? annualFeeJMonthRaw : null;
  const paymentCount = buildMonthlySlots({
    totalMonths: installmentCount,
    startJYear,
    startJMonth,
    firstInstallmentAtStart,
    annualFee,
    annualFeeJMonth,
  }).filter((slot) => !slot.isAnnualFee).length;
  if (paymentCount < 1) return { error: "برنامه وام باید حداقل یک قسط عادی داشته باشد" };
  const interestRate =
    calculationMode === "rate"
      ? calculateInterestRate(principal, paymentCount, fallbackInstallmentAmount)
      : submittedInterestRate;
  if (interestRate < 0 || interestRate > 100) return { error: "نرخ سود سالانه نامعتبر است" };
  const { installmentAmount, rows } = buildScheduleRows({
    planId,
    principal,
    totalMonths: installmentCount,
    fallbackInstallmentAmount,
    interestRate,
    calculationMode: fallbackInstallmentAmount > 0 ? "submitted" : calculationMode,
    startJYear,
    startJMonth,
    dueDay,
    firstInstallmentAtStart,
    annualFee,
    annualFeeJMonth,
  });

  const keyFor = (row: { isAnnualFee?: boolean | null; seq: number }) =>
    `${row.isAnnualFee ? "fee" : "installment"}-${row.seq}`;
  const generatedKeys = new Set(rows.map(keyFor));
  const lockedPayments = plan.payments.filter(
    (payment) =>
      payment.paidAmount > 0 ||
      payment.status !== "pending" ||
      payment.chequeLinks.length > 0,
  );
  const missingLocked = lockedPayments.find((payment) => !generatedKeys.has(keyFor(payment)));
  if (missingLocked) {
    return {
      error:
        "این تغییر بعضی اقساط پرداخت‌شده یا چک‌دار را از برنامه حذف می‌کند. اول آن پرداخت/چک‌ها را جدا کنید یا اقساط را تک‌به‌تک ویرایش کنید.",
    };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(plans)
      .set({
        title,
        principal,
        interestRate,
        installmentCount,
        installmentAmount,
        startJYear,
        startJMonth,
        dueDay,
        firstInstallmentAtStart,
        annualFee,
        annualFeeJMonth,
        lateFee,
        notes,
      })
      .where(eq(plans.id, planId));

    const mutableByKey = new Map(
      plan.payments
        .filter((payment) => !lockedPayments.some((locked) => locked.id === payment.id))
        .map((payment) => [keyFor(payment), payment]),
    );
    const lockedByKey = new Map(lockedPayments.map((payment) => [keyFor(payment), payment]));

    for (const row of rows) {
      const key = keyFor(row);
      const locked = lockedByKey.get(key);
      if (locked) {
        await tx
          .update(payments)
          .set({
            dueDate: row.dueDate,
            isAnnualFee: row.isAnnualFee ?? false,
            notes:
              row.notes ??
              (locked.notes === "قسط اول ابتدای دوره" ? null : locked.notes),
          })
          .where(eq(payments.id, locked.id));
        continue;
      }

      const existing = mutableByKey.get(key);
      if (existing) {
        await tx
          .update(payments)
          .set({
            dueDate: row.dueDate,
            amount: row.amount,
            isAnnualFee: row.isAnnualFee ?? false,
            notes: row.notes ?? null,
          })
          .where(eq(payments.id, existing.id));
        mutableByKey.delete(key);
      } else {
        await tx.insert(payments).values(row);
      }
    }

    for (const payment of mutableByKey.values()) {
      await tx.delete(payments).where(eq(payments.id, payment.id));
    }
  });

  revalidateAll();
  return { ok: true };
}

export async function deletePlan(id: number) {
  await db.delete(plans).where(eq(plans.id, id));
  revalidateAll();
  return { ok: true };
}

export async function updatePlanTitle(id: number, titleInput: string) {
  const title = titleInput.trim();
  if (!title) return { error: "عنوان الزامی است" };

  await db.update(plans).set({ title }).where(eq(plans.id, id));
  revalidateAll();
  return { ok: true };
}

/** Record a payment. No amount = pay remaining in full. Supports partial payment. */
export async function recordPayment(paymentId: number, amountInput?: string) {
  const payment = await db.query.payments.findFirst({
    where: eq(payments.id, paymentId),
  });
  if (!payment) return { error: "قسط پیدا نشد" };

  const remaining = payment.amount - payment.paidAmount;
  const amount = amountInput ? Math.min(parseMoney(amountInput), remaining) : remaining;
  if (amount <= 0) return { error: "مبلغ نامعتبر است" };

  const newPaid = payment.paidAmount + amount;
  await db
    .update(payments)
    .set({
      paidAmount: newPaid,
      status: newPaid >= payment.amount ? "paid" : "partial",
      paidAt: newPaid >= payment.amount ? new Date() : payment.paidAt,
    })
    .where(eq(payments.id, paymentId));

  revalidateAll();
  return { ok: true };
}

export async function undoPayment(
  paymentId: number,
): Promise<{ ok?: boolean; error?: string }> {
  await db
    .update(payments)
    .set({ paidAmount: 0, status: "pending", paidAt: null })
    .where(eq(payments.id, paymentId));
  revalidateAll();
  return { ok: true };
}

/** Manual adjustment: real terms vary — amount and/or due date. */
export async function adjustPayment(
  paymentId: number,
  data: { amount?: string; dueDate?: string; notes?: string },
) {
  const payment = await db.query.payments.findFirst({
    where: eq(payments.id, paymentId),
  });
  if (!payment) return { error: "قسط پیدا نشد" };

  const patch: Partial<typeof payments.$inferInsert> = {};
  if (data.amount !== undefined) {
    const amount = parseMoney(data.amount);
    if (amount <= 0) return { error: "مبلغ نامعتبر است" };
    patch.amount = amount;
    patch.status =
      payment.paidAmount >= amount ? "paid" : payment.paidAmount > 0 ? "partial" : "pending";
  }
  if (data.dueDate) patch.dueDate = data.dueDate;
  if (data.notes !== undefined) patch.notes = data.notes.trim() || null;

  await db.update(payments).set(patch).where(eq(payments.id, paymentId));
  revalidateAll();
  return { ok: true };
}

/** Add the plan's late fee onto an overdue installment. */
export async function applyLateFee(paymentId: number) {
  const payment = await db.query.payments.findFirst({
    where: eq(payments.id, paymentId),
    with: { plan: true },
  });
  if (!payment) return { error: "قسط پیدا نشد" };
  if (!payment.plan.lateFee) return { error: "جریمه دیرکرد برای این طرح تعریف نشده" };

  await db
    .update(payments)
    .set({
      amount: payment.amount + payment.plan.lateFee,
      status: payment.status === "paid" ? "partial" : payment.status,
      notes: [payment.notes, "جریمه دیرکرد اضافه شد"].filter(Boolean).join(" — "),
    })
    .where(eq(payments.id, paymentId));

  revalidateAll();
  return { ok: true };
}
