"use server";
import { requireAuth } from "@/lib/auth";

import { db } from "@/db";
import { customReminders } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createReminder(formData: FormData) {
  await requireAuth();
  const title = String(formData.get("title") ?? "").trim();
  const dueDate = String(formData.get("dueDate") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!title) return { error: "عنوان الزامی است" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: "تاریخ نامعتبر است" };

  await db.insert(customReminders).values({ title, dueDate, note });
  revalidateAll();
  return { ok: true };
}

export async function toggleReminder(id: number, done: boolean) {
  await requireAuth();
  await db.update(customReminders).set({ done }).where(eq(customReminders.id, id));
  revalidateAll();
  return { ok: true };
}

export async function deleteReminder(id: number) {
  await requireAuth();
  await db.delete(customReminders).where(eq(customReminders.id, id));
  revalidateAll();
  return { ok: true };
}
