"use server";
import { requireAuth } from "@/lib/auth";

import { db } from "@/db";
import { cheques, chequeLinks, payments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { parseMoney } from "@/lib/format";

function revalidateAll() {
  revalidatePath("/", "layout");
}

const CHEQUE_STATUSES = ["pending", "deposited", "paid", "bounced", "cancelled"] as const;
type ChequeStatus = (typeof CHEQUE_STATUSES)[number];

export async function createCheque(formData: FormData) {
  await requireAuth();
  const chequeNumber = String(formData.get("chequeNumber") ?? "").trim();
  const amount = parseMoney(String(formData.get("amount") ?? ""));
  const bankName = String(formData.get("bankName") ?? "").trim();
  const payee = String(formData.get("payee") ?? "").trim();
  const dueDate = String(formData.get("dueDate") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const paymentIds = formData
    .getAll("paymentIds")
    .map(Number)
    .filter(Boolean);

  if (!chequeNumber) return { error: "شماره چک الزامی است" };
  if (!amount) return { error: "مبلغ چک الزامی است" };
  if (!bankName) return { error: "نام بانک الزامی است" };
  if (!payee) return { error: "گیرنده چک الزامی است" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: "تاریخ سررسید نامعتبر است" };

  const [cheque] = await db
    .insert(cheques)
    .values({ chequeNumber, amount, bankName, payee, dueDate, notes })
    .returning();

  if (paymentIds.length) {
    await db
      .insert(chequeLinks)
      .values(paymentIds.map((paymentId) => ({ chequeId: cheque.id, paymentId })))
      .onConflictDoNothing();
  }

  revalidateAll();
  return { ok: true, id: cheque.id };
}

/**
 * Change cheque status. Marking a cheque "paid" settles its linked
 * installment payments in full.
 */
export async function updateChequeStatus(chequeId: number, status: string) {
  await requireAuth();
  if (!CHEQUE_STATUSES.includes(status as ChequeStatus))
    return { error: "وضعیت نامعتبر است" };

  await db
    .update(cheques)
    .set({ status: status as ChequeStatus })
    .where(eq(cheques.id, chequeId));

  if (status === "paid") {
    const links = await db.query.chequeLinks.findMany({
      where: eq(chequeLinks.chequeId, chequeId),
      with: { payment: true },
    });
    const ids = links
      .filter((l) => l.payment.status !== "paid")
      .map((l) => l.paymentId);
    if (ids.length) {
      const linked = links.filter((l) => ids.includes(l.paymentId));
      for (const l of linked) {
        await db
          .update(payments)
          .set({ paidAmount: l.payment.amount, status: "paid", paidAt: new Date() })
          .where(eq(payments.id, l.paymentId));
      }
    }
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteCheque(
  chequeId: number,
): Promise<{ ok?: boolean; error?: string }> {
  await requireAuth();
  await db.delete(cheques).where(eq(cheques.id, chequeId));
  revalidateAll();
  return { ok: true };
}

/** Replace the set of installment payments this cheque covers. */
export async function setChequeLinks(
  chequeId: number,
  paymentIds: number[],
): Promise<{ ok?: boolean; error?: string }> {
  await requireAuth();
  await db.delete(chequeLinks).where(eq(chequeLinks.chequeId, chequeId));
  if (paymentIds.length) {
    await db
      .insert(chequeLinks)
      .values(paymentIds.map((paymentId) => ({ chequeId, paymentId })))
      .onConflictDoNothing();
  }
  revalidateAll();
  return { ok: true };
}
