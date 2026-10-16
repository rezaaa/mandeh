import "server-only";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { assets } from "@/db/schema";
import { ensureBackfill, getQuotes } from "./assets";

const TICK_MS = 60 * 60 * 1000;
const globalRef = globalThis as unknown as { __mandehAssetTimer?: NodeJS.Timeout };

/** Refresh quotes (if the 1h cache expired) and record today's snapshot — only when there are assets. */
export async function runAssetTick(): Promise<void> {
  const [{ n }] = await db.select({ n: count() }).from(assets);
  if (!n) return;
  ensureBackfill();
  await getQuotes();
}

/** Hourly tick; safe to call more than once (dev HMR, multiple imports). */
export function startAssetScheduler(): void {
  if (globalRef.__mandehAssetTimer) return;
  const tick = () => runAssetTick().catch((err) => console.error("[assets] price tick failed:", err));
  const timer = setInterval(tick, TICK_MS);
  timer.unref?.();
  globalRef.__mandehAssetTimer = timer;
  const first = setTimeout(tick, 20_000);
  first.unref?.();
  console.log("[assets] hourly price refresh scheduled");
}
