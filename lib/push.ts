import "server-only";
import webpush from "web-push";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appState, pushSubscriptions, type PushSubscriptionRow } from "@/db/schema";
import { buildReminderFeed } from "./data";
import { todayISO } from "./jalali";
import { buildDigest, parsePushHour, type Digest } from "./push-digest";

export const LAST_DIGEST_KEY = "push:last_digest_day";

export type PushConfig = { publicKey: string; privateKey: string; subject: string };

/** VAPID settings from the environment, or null when push is not configured. */
export function getPushConfig(): PushConfig | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  if (!/^(mailto:|https?:\/\/)/.test(subject)) return null;
  return { publicKey, privateKey, subject };
}

export function getPushHour(): number {
  return parsePushHour(process.env.PUSH_HOUR);
}

let vapidApplied: string | null = null;
function client(): typeof webpush | null {
  const cfg = getPushConfig();
  if (!cfg) return null;
  if (vapidApplied !== cfg.publicKey) {
    webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
    vapidApplied = cfg.publicKey;
  }
  return webpush;
}

export type SendResult = { ok: boolean; removed: boolean; error?: string };

/** Push one payload to one device; drops the subscription if the push service says it is gone. */
export async function sendToSubscription(row: PushSubscriptionRow, payload: Digest): Promise<SendResult> {
  const wp = client();
  if (!wp) return { ok: false, removed: false, error: "push not configured" };
  try {
    await wp.sendNotification(
      { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
      JSON.stringify(payload),
      { TTL: 12 * 60 * 60, urgency: "normal" },
    );
    await db
      .update(pushSubscriptions)
      .set({ lastSentAt: new Date(), lastError: null })
      .where(eq(pushSubscriptions.id, row.id));
    return { ok: true, removed: false };
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    const message = err instanceof Error ? err.message : String(err);
    if (status === 404 || status === 410) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, row.id));
      return { ok: false, removed: true, error: message };
    }
    await db
      .update(pushSubscriptions)
      .set({ lastError: `${status ?? ""} ${message}`.trim().slice(0, 500) })
      .where(eq(pushSubscriptions.id, row.id));
    return { ok: false, removed: false, error: message };
  }
}

export type BroadcastResult = { sent: number; failed: number; removed: number };

export async function broadcast(payload: Digest): Promise<BroadcastResult> {
  const rows = await db.query.pushSubscriptions.findMany();
  const results = await Promise.all(rows.map((row) => sendToSubscription(row, payload)));
  return {
    sent: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok && !r.removed).length,
    removed: results.filter((r) => r.removed).length,
  };
}

export type DigestRunResult =
  | { status: "no-config" }
  | { status: "no-subscribers" }
  | { status: "nothing-due" }
  | ({ status: "sent" } & BroadcastResult);

/** Build today's digest from the reminder feed and push it to every device. */
export async function sendDailyDigest(): Promise<DigestRunResult> {
  if (!getPushConfig()) return { status: "no-config" };
  const count = await db.$count(pushSubscriptions);
  if (count === 0) return { status: "no-subscribers" };
  const today = todayISO();
  const digest = buildDigest(await buildReminderFeed(today), today);
  if (!digest) return { status: "nothing-due" };
  return { status: "sent", ...(await broadcast(digest)) };
}

export async function getAppState(key: string): Promise<string | null> {
  const row = await db.query.appState.findFirst({ where: eq(appState.key, key) });
  return row?.value ?? null;
}

export async function setAppState(key: string, value: string): Promise<void> {
  await db
    .insert(appState)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: appState.key, set: { value, updatedAt: new Date() } });
}
