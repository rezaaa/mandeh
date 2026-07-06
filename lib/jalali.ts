import { toJalaali, toGregorian, jalaaliMonthLength } from "jalaali-js";

export type JDate = { jy: number; jm: number; jd: number };

export const J_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

export const J_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

export const J_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;

/** Today's date in Tehran timezone as ISO string YYYY-MM-DD */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
  }).format(new Date());
}

export function todayJalali(): JDate {
  return isoToJalali(todayISO());
}

export function isoToJalali(iso: string): JDate {
  const [gy, gm, gd] = iso.split("-").map(Number);
  return toJalaali(gy, gm, gd);
}

export function jalaliToISO(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;
}

export function jMonthLength(jy: number, jm: number): number {
  return jalaaliMonthLength(jy, jm);
}

/** Clamp a due day (e.g. 31 = end of month) to the actual month length. */
export function clampDay(jy: number, jm: number, day: number): number {
  return Math.min(day, jMonthLength(jy, jm));
}

/** Add n months to a Jalali year/month pair. */
export function addJMonths(
  jy: number,
  jm: number,
  n: number,
): { jy: number; jm: number } {
  const total = (jy * 12 + (jm - 1)) + n;
  return { jy: Math.floor(total / 12), jm: (total % 12) + 1 };
}

/** Saturday-first weekday index (0 = شنبه … 6 = جمعه) for an ISO date. */
export function jWeekdayIndex(iso: string): number {
  const d = new Date(iso + "T12:00:00Z");
  return (d.getUTCDay() + 1) % 7;
}

/** "۱۵ مرداد ۱۴۰۳" */
export function formatJDate(iso: string): string {
  const { jy, jm, jd } = isoToJalali(iso);
  return `${toFaDigits(jd)} ${J_MONTHS[jm - 1]} ${toFaDigits(jy)}`;
}

/** "مرداد ۱۴۰۳" */
export function formatJMonth(jy: number, jm: number): string {
  return `${J_MONTHS[jm - 1]} ${toFaDigits(jy)}`;
}

/** First/last day of a Jalali month as ISO strings. */
export function jMonthRange(jy: number, jm: number): { start: string; end: string } {
  return {
    start: jalaliToISO(jy, jm, 1),
    end: jalaliToISO(jy, jm, jMonthLength(jy, jm)),
  };
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole-day difference: iso - todayIso */
export function daysUntil(iso: string, from: string = todayISO()): number {
  const a = new Date(iso + "T12:00:00Z").getTime();
  const b = new Date(from + "T12:00:00Z").getTime();
  return Math.round((a - b) / 86_400_000);
}

export function toFaDigits(value: number | string): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(value).replace(/\d/g, (d) => fa[Number(d)]);
}
