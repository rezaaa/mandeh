"use client";

import { useMemo, useState } from "react";
import {
  J_MONTHS,
  jMonthLength,
  jalaliToISO,
  todayJalali,
  toFaDigits,
} from "@/lib/jalali";
import { cn } from "@/lib/utils";

export const selectCls =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * Jalali date picker: year / month / day native selects.
 * Emits a hidden input `name` with the Gregorian ISO date.
 */
export function JalaliDateFields({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue?: { jy: number; jm: number; jd: number };
}) {
  const t = todayJalali();
  const [jy, setJy] = useState(defaultValue?.jy ?? t.jy);
  const [jm, setJm] = useState(defaultValue?.jm ?? t.jm);
  const [jd, setJd] = useState(defaultValue?.jd ?? t.jd);

  const len = jMonthLength(jy, jm);
  const day = Math.min(jd, len);
  const iso = useMemo(() => jalaliToISO(jy, jm, day), [jy, jm, day]);
  const years = Array.from({ length: 31 }, (_, i) => t.jy - 5 + i);

  return (
    <div className="grid grid-cols-3 gap-2" dir="rtl">
      <select
        aria-label="روز"
        className={cn(selectCls)}
        value={day}
        onChange={(e) => setJd(Number(e.target.value))}
      >
        {Array.from({ length: len }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {toFaDigits(i + 1)}
          </option>
        ))}
      </select>
      <select
        aria-label="ماه"
        className={cn(selectCls)}
        value={jm}
        onChange={(e) => setJm(Number(e.target.value))}
      >
        {J_MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label="سال"
        className={cn(selectCls)}
        value={jy}
        onChange={(e) => setJy(Number(e.target.value))}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {toFaDigits(y)}
          </option>
        ))}
      </select>
      <input type="hidden" name={name} value={iso} />
    </div>
  );
}

/** Year + month selects (no day) for plan start. Emits `<prefix>JYear` / `<prefix>JMonth`. */
export function JalaliMonthFields({
  prefix,
  defaultValue,
}: {
  prefix: string;
  defaultValue?: { jy: number; jm: number };
}) {
  const t = todayJalali();
  const [jy, setJy] = useState(defaultValue?.jy ?? t.jy);
  const [jm, setJm] = useState(defaultValue?.jm ?? t.jm);
  const years = Array.from({ length: 31 }, (_, i) => t.jy - 5 + i);

  return (
    <div className="grid grid-cols-2 gap-2" dir="rtl">
      <select
        aria-label="ماه"
        name={`${prefix}JMonth`}
        className={cn(selectCls)}
        value={jm}
        onChange={(e) => setJm(Number(e.target.value))}
      >
        {J_MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label="سال"
        name={`${prefix}JYear`}
        className={cn(selectCls)}
        value={jy}
        onChange={(e) => setJy(Number(e.target.value))}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {toFaDigits(y)}
          </option>
        ))}
      </select>
    </div>
  );
}
