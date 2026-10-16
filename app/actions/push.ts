"use server";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { requireAuth } from "@/lib/auth";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { buildReminderFeed } from "@/lib/data";
import { todayISO } from "@/lib/jalali";
import { getPushConfig, sendToSubscription } from "@/lib/push";
import { buildDigest } from "@/lib/push-digest";

export type PushSubscriptionInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

function validSubscription(input: unknown): input is PushSubscriptionInput {
  if (!input || typeof input !== "object") return false;
  const { endpoint, keys } = input as Record<string, unknown>;
  if (typeof endpoint !== "string" || endpoint.length > 2048 || !/^https:\/\//.test(endpoint)) return false;
  if (!keys || typeof keys !== "object") return false;
  const { p256dh, auth } = keys as Record<string, unknown>;
  return (
    typeof p256dh === "string" && p256dh.length > 0 && p256dh.length <= 512 &&
    typeof auth === "string" && auth.length > 0 && auth.length <= 512
  );
}

export async function savePushSubscription(input: unknown) {
  await requireAuth();
  if (!getPushConfig()) return { error: "اعلان‌ها روی سرور پیکربندی نشده است" };
  if (!validSubscription(input)) return { error: "اشتراک اعلان نامعتبر است" };
  const userAgent = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth, userAgent })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { p256dh: input.keys.p256dh, auth: input.keys.auth, userAgent, lastError: null },
    });
  return { ok: true };
}

export async function removePushSubscription(endpoint: unknown) {
  await requireAuth();
  if (typeof endpoint !== "string") return { error: "اشتراک اعلان نامعتبر است" };
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  return { ok: true };
}

/** Push today's digest (or a hello message when nothing is due) to the calling device only. */
export async function sendTestPush(endpoint: unknown) {
  await requireAuth();
  if (typeof endpoint !== "string") return { error: "اشتراک اعلان نامعتبر است" };
  const row = await db.query.pushSubscriptions.findFirst({ where: eq(pushSubscriptions.endpoint, endpoint) });
  if (!row) return { error: "این دستگاه هنوز ثبت نشده است" };

  const today = todayISO();
  const digest = buildDigest(await buildReminderFeed(today), today) ?? {
    title: "اعلان‌ها فعال شد ✅",
    body: "فعلاً سررسید نزدیکی ندارید. خلاصهٔ روزانه هر روز صبح برای شما ارسال می‌شود.",
    url: "/reminders",
    tag: "mandeh-test",
  };
  const result = await sendToSubscription(row, { ...digest, tag: `${digest.tag}-test-${Date.now()}` });
  if (!result.ok) {
    return { error: result.removed ? "اشتراک منقضی شده بود و حذف شد؛ دوباره فعال کنید" : `ارسال ناموفق: ${result.error}` };
  }
  return { ok: true };
}
