// Kept free of relative imports so it can run under plain Node (tests, scripts)
// as well as inside Next. Mirrors toFaDigits/formatMoney from lib/jalali and lib/format.
function toFaDigits(value: number | string): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(value).replace(/\d/g, (d) => fa[Number(d)]);
}

function formatMoney(amount: number): string {
  return `${new Intl.NumberFormat("fa-IR").format(amount)} تومان`;
}

/** Minimal shape of a reminder feed item that the digest needs. */
export type DigestFeedItem = {
  title: string;
  amount: number | null;
  days: number; // negative = overdue
};

export type Digest = {
  title: string;
  body: string;
  url: string;
  tag: string;
};

/** Push is sent for overdue items, today's items and the 1/3/7-day checkpoints. */
export const DIGEST_CHECKPOINT_DAYS = new Set([1, 3, 7]);

export function selectDigestItems<T extends DigestFeedItem>(feed: T[]): T[] {
  return feed.filter((item) => item.days <= 0 || DIGEST_CHECKPOINT_DAYS.has(item.days));
}

export function daysLabel(days: number): string {
  if (days < 0) return `${toFaDigits(Math.abs(days))} روز گذشته`;
  if (days === 0) return "امروز";
  if (days === 1) return "فردا";
  return `${toFaDigits(days)} روز دیگر`;
}

const MAX_LINES = 4;

/** Build the daily notification, or null when nothing needs attention today. */
export function buildDigest(feed: DigestFeedItem[], today: string): Digest | null {
  const items = selectDigestItems(feed).sort((a, b) => a.days - b.days);
  if (items.length === 0) return null;

  const overdue = items.filter((i) => i.days < 0).length;
  const dueToday = items.filter((i) => i.days === 0).length;
  const upcoming = items.length - overdue - dueToday;

  const parts: string[] = [];
  if (overdue) parts.push(`${toFaDigits(overdue)} مورد معوق`);
  if (dueToday) parts.push(`${toFaDigits(dueToday)} سررسید امروز`);
  if (upcoming) parts.push(`${toFaDigits(upcoming)} سررسید نزدیک`);

  const lines = items.slice(0, MAX_LINES).map((i) => {
    const amount = i.amount != null ? ` — ${formatMoney(i.amount)}` : "";
    return `• ${toFaDigits(i.title)} — ${daysLabel(i.days)}${amount}`;
  });
  if (items.length > MAX_LINES) {
    lines.push(`و ${toFaDigits(items.length - MAX_LINES)} مورد دیگر…`);
  }

  return {
    title: parts.join("، "),
    body: lines.join("\n"),
    url: "/reminders",
    tag: `mandeh-digest-${today}`,
  };
}

export type TehranClock = { date: string; hour: number };

/** Current calendar date (YYYY-MM-DD) and hour (0-23) in Asia/Tehran. */
export function tehranClock(now: Date = new Date()): TehranClock {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")) % 24,
  };
}

/** Parse PUSH_HOUR; falls back to 8 for anything that is not 0-23. */
export function parsePushHour(raw: string | undefined, fallback = 8): number {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : fallback;
}

/** Send once per Tehran day, at or after the configured hour. */
export function shouldSendDigest(
  clock: TehranClock,
  lastSentDay: string | null | undefined,
  sendHour: number,
): boolean {
  return clock.hour >= sendHour && lastSentDay !== clock.date;
}
