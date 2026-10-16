import "server-only";
import {
  LAST_DIGEST_KEY,
  getAppState,
  getPushConfig,
  getPushHour,
  sendDailyDigest,
  setAppState,
  type DigestRunResult,
} from "./push";
import { shouldSendDigest, tehranClock } from "./push-digest";

const TICK_MS = 60_000;
const globalRef = globalThis as unknown as { __mandehPushTimer?: NodeJS.Timeout };

/** Send the digest if today's (Tehran) send window has opened and nothing was sent yet. */
export async function runDigestIfDue(now: Date = new Date()): Promise<DigestRunResult | null> {
  const clock = tehranClock(now);
  const lastSentDay = await getAppState(LAST_DIGEST_KEY);
  if (!shouldSendDigest(clock, lastSentDay, getPushHour())) return null;
  // Claim the day before sending so overlapping ticks or restarts cannot double-send.
  await setAppState(LAST_DIGEST_KEY, clock.date);
  const result = await sendDailyDigest();
  console.log(`[push] daily digest ${clock.date}:`, JSON.stringify(result));
  return result;
}

/** Start the once-a-minute check. Safe to call more than once (dev HMR, multiple imports). */
export function startPushScheduler(): void {
  if (globalRef.__mandehPushTimer) return;
  if (!getPushConfig()) {
    console.log("[push] VAPID keys not set; daily reminder push is disabled");
    return;
  }
  const tick = () =>
    runDigestIfDue().catch((err) => console.error("[push] digest tick failed:", err));
  const timer = setInterval(tick, TICK_MS);
  timer.unref?.();
  globalRef.__mandehPushTimer = timer;
  const first = setTimeout(tick, 5_000);
  first.unref?.();
  console.log(`[push] daily reminder digest scheduled for ${getPushHour()}:00 Asia/Tehran`);
}
