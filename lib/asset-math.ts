import type { Asset, AssetKind, GoldForm, PriceSymbol } from "../db/schema";

/** Pure valuation + chart-series helpers for the assets feature (no DB, no network). */

function toFaDigits(value: number | string): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(value).replace(/\d/g, (d) => fa[Number(d)]);
}

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  gold: "طلا",
  btc: "بیت‌کوین",
  usdt: "تتر",
};

export const GOLD_FORM_LABELS: Record<GoldForm, string> = {
  melted: "طلای آب‌شده",
  jewelry: "زیورآلات",
  coin_emami: "سکه امامی",
  coin_bahar: "سکه بهار آزادی",
  coin_nim: "نیم‌سکه",
  coin_rob: "ربع‌سکه",
  coin_gerami: "سکه گرمی",
};

export const PRICE_SYMBOL_LABELS: Record<PriceSymbol, string> = {
  gold18: "طلای ۱۸ عیار (گرم)",
  coin_emami: "سکه امامی",
  coin_bahar: "سکه بهار آزادی",
  coin_nim: "نیم‌سکه",
  coin_rob: "ربع‌سکه",
  coin_gerami: "سکه گرمی",
  btc: "بیت‌کوین",
  usdt: "تتر",
};

export type CoinForm = Exclude<GoldForm, "melted" | "jewelry">;

/**
 * Gold content of each coin as grams of 18k-equivalent
 * (coin weight × 0.900 fineness ÷ 0.750). Only used when no coin quote is available,
 * so the value ignores the coin premium.
 */
export const COIN_GOLD_18K_EQUIVALENT: Record<CoinForm, number> = {
  coin_emami: 8.133 * 1.2,
  coin_bahar: 8.133 * 1.2,
  coin_nim: 4.0665 * 1.2,
  coin_rob: 2.03325 * 1.2,
  coin_gerami: 1 * 1.2,
};

export const KARATS = [18, 21, 22, 24] as const;

export type Quote = { price: number; source: string; at: string };
export type QuoteMap = Partial<Record<PriceSymbol, Quote>>;
export type PriceMap = Partial<Record<PriceSymbol, number>>;

export type AssetLike = Pick<Asset, "kind" | "goldForm" | "quantity" | "karat">;

export function isCoin(form: GoldForm | null | undefined): form is CoinForm {
  return !!form && form.startsWith("coin_");
}

/** Which price symbol an asset is valued with. */
export function priceSymbolFor(asset: Pick<Asset, "kind" | "goldForm">): PriceSymbol {
  if (asset.kind === "btc") return "btc";
  if (asset.kind === "usdt") return "usdt";
  if (isCoin(asset.goldForm)) return asset.goldForm;
  return "gold18";
}

export function quotesToPrices(quotes: QuoteMap): PriceMap {
  const out: PriceMap = {};
  for (const [k, q] of Object.entries(quotes)) if (q) out[k as PriceSymbol] = q.price;
  return out;
}

/** Toman value of one unit (gram / coin / BTC / USDT) or null when no usable price. */
export function unitPrice(asset: AssetLike, prices: PriceMap): number | null {
  if (asset.kind === "btc" || asset.kind === "usdt") {
    const p = prices[asset.kind];
    return p ? p : null;
  }
  const gold18 = prices.gold18;
  if (isCoin(asset.goldForm)) {
    const quoted = prices[asset.goldForm];
    if (quoted) return quoted;
    return gold18 ? gold18 * COIN_GOLD_18K_EQUIVALENT[asset.goldForm] : null;
  }
  if (!gold18) return null;
  const karat = asset.karat ?? 18;
  return gold18 * (karat / 18);
}

/** Total Toman value of a holding, rounded to whole Toman. */
export function assetValue(asset: AssetLike, prices: PriceMap): number | null {
  const unit = unitPrice(asset, prices);
  if (unit === null) return null;
  return Math.round(unit * asset.quantity);
}

/** Whether a coin was valued from its gold content rather than a market quote. */
export function usesWeightFallback(asset: AssetLike, prices: PriceMap): boolean {
  return isCoin(asset.goldForm) && !prices[asset.goldForm] && !!prices.gold18;
}

export function parseDecimal(input: string): number {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  const ar = "٠١٢٣٤٥٦٧٨٩";
  let s = "";
  for (const ch of input) {
    const fi = fa.indexOf(ch);
    const ai = ar.indexOf(ch);
    if (fi >= 0) s += String(fi);
    else if (ai >= 0) s += String(ai);
    else if (ch === "٫" || ch === "/" || ch === ".") s += ".";
    else if (/[0-9]/.test(ch)) s += ch;
  }
  const firstDot = s.indexOf(".");
  if (firstDot >= 0) s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

/** "۱۲٫۵" — Persian digits, trailing zeros trimmed, up to `maxFraction` decimals. */
export function formatQuantity(n: number, maxFraction = 3): string {
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: maxFraction }).format(n);
}

export function quantityUnit(asset: Pick<Asset, "kind" | "goldForm">): string {
  if (asset.kind === "btc") return "BTC";
  if (asset.kind === "usdt") return "USDT";
  return isCoin(asset.goldForm) ? "عدد" : "گرم";
}

export function quantityLabel(asset: AssetLike): string {
  const digits = asset.kind === "btc" ? 8 : asset.kind === "usdt" ? 2 : 3;
  return `${formatQuantity(asset.quantity, digits)} ${quantityUnit(asset)}`;
}

export function assetSubtitle(asset: AssetLike): string {
  if (asset.kind !== "gold") return ASSET_KIND_LABELS[asset.kind];
  const form = GOLD_FORM_LABELS[asset.goldForm ?? "melted"];
  if (isCoin(asset.goldForm)) return form;
  return `${form} · ${toFaDigits(asset.karat ?? 18)} عیار`;
}

// ---------- chart series ----------

export type PricePoint = { date: string; price: number };
export type SeriesPoint = { date: string; value: number };
export type HistoryMap = Partial<Record<PriceSymbol, PricePoint[]>>;

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Inclusive list of ISO dates ending at `end`, `days` long. */
export function dateRange(end: string, days: number): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(addDays(end, -i));
  return out;
}

/**
 * Forward-fill a sorted price history onto `dates`: each date gets the latest price
 * at or before it; dates before the first known price get null.
 */
export function forwardFill(points: PricePoint[], dates: string[]): (number | null)[] {
  const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const out: (number | null)[] = [];
  let i = 0;
  let last: number | null = null;
  for (const d of dates) {
    while (i < sorted.length && sorted[i].date <= d) last = sorted[i++].price;
    out.push(last);
  }
  return out;
}

export type ValuedAsset = AssetLike & { id: number; purchaseDate: string | null };

/**
 * Daily Toman value of each asset and of the whole portfolio over `dates`.
 * An asset counts from its purchase date (or always, when unknown); days with no
 * price yet are skipped for that asset. The total only includes days where at least
 * one asset could be valued.
 */
export function buildValueSeries(
  assets: ValuedAsset[],
  history: HistoryMap,
  dates: string[],
): { total: SeriesPoint[]; perAsset: Record<number, SeriesPoint[]> } {
  const filled = new Map<PriceSymbol, (number | null)[]>();
  const fillFor = (sym: PriceSymbol) => {
    if (!filled.has(sym)) filled.set(sym, forwardFill(history[sym] ?? [], dates));
    return filled.get(sym)!;
  };
  const gold18 = fillFor("gold18");
  const perAsset: Record<number, SeriesPoint[]> = {};
  const totals: (number | null)[] = dates.map(() => null);

  for (const a of assets) {
    const sym = priceSymbolFor(a);
    const own = fillFor(sym);
    const series: SeriesPoint[] = [];
    dates.forEach((date, i) => {
      if (a.purchaseDate && date < a.purchaseDate) return;
      const prices: PriceMap = { gold18: gold18[i] ?? undefined, [sym]: own[i] ?? undefined };
      const v = assetValue(a, prices);
      if (v === null) return;
      series.push({ date, value: v });
      totals[i] = (totals[i] ?? 0) + v;
    });
    perAsset[a.id] = series;
  }

  const total: SeriesPoint[] = [];
  dates.forEach((date, i) => {
    if (totals[i] !== null) total.push({ date, value: totals[i]! });
  });
  return { total, perAsset };
}

/** Change between first and last point of a series. */
export function seriesChange(series: SeriesPoint[]): { abs: number; pct: number } | null {
  if (series.length < 2) return null;
  const first = series[0].value;
  const last = series[series.length - 1].value;
  if (!first) return null;
  return { abs: last - first, pct: ((last - first) / first) * 100 };
}

export const CHART_RANGES = [
  { key: "1m", label: "۱ ماه", days: 30 },
  { key: "3m", label: "۳ ماه", days: 90 },
  { key: "1y", label: "۱ سال", days: 365 },
  { key: "2y", label: "۲ سال", days: 730 },
] as const;
export type ChartRangeKey = (typeof CHART_RANGES)[number]["key"];
