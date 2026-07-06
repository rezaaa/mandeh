import { toFaDigits } from "./jalali";

/** "۱۲٬۵۰۰٬۰۰۰ تومان" */
export function formatMoney(amount: number): string {
  return `${new Intl.NumberFormat("fa-IR").format(amount)} تومان`;
}

/** Compact money without unit, for tight cells. */
export function formatNumber(amount: number): string {
  return new Intl.NumberFormat("fa-IR").format(amount);
}

/** "۱۲ میلیون"، "۱٫۵ میلیارد" — for tight calendar cells and chips. */
export function formatCompactMoney(amount: number): string {
  return new Intl.NumberFormat("fa-IR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);
}

/** Parse user money input: accepts Persian/Arabic digits, commas, spaces. */
export function parseMoney(input: string): number {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  const ar = "٠١٢٣٤٥٦٧٨٩";
  const normalized = input
    .split("")
    .map((ch) => {
      const fi = fa.indexOf(ch);
      if (fi >= 0) return String(fi);
      const ai = ar.indexOf(ch);
      if (ai >= 0) return String(ai);
      return ch;
    })
    .join("")
    .replace(/[^0-9]/g, "");
  return normalized ? Number(normalized) : 0;
}

export { toFaDigits };

export const CHEQUE_STATUS_LABELS: Record<string, string> = {
  pending: "در انتظار",
  deposited: "واگذار به بانک",
  paid: "پاس شده",
  bounced: "برگشتی",
  cancelled: "باطل شده",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "پرداخت نشده",
  partial: "پرداخت جزئی",
  paid: "پرداخت شده",
};

export const IRAN_BANKS = [
  "ملت",
  "ملی",
  "صادرات",
  "تجارت",
  "سپه",
  "کشاورزی",
  "مسکن",
  "رفاه",
  "پارسیان",
  "پاسارگاد",
  "سامان",
  "اقتصاد نوین",
  "آینده",
  "شهر",
  "دی",
  "سینا",
  "کارآفرین",
  "خاورمیانه",
  "رسالت",
  "پست بانک",
  "سایر",
] as const;
