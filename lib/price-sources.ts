import type { PriceSymbol } from "../db/schema";
import type { QuoteMap } from "./asset-math";

/**
 * Keyless Iranian price feeds, normalised to whole Toman.
 *  - 18k gold / gram : Milli → Wallgold → TGJU
 *  - coins           : TGJU (one request covers all five)
 *  - BTC / USDT      : Nobitex → Wallex
 * Pure functions take the parsed payload so they can be unit-tested; `fetchAllQuotes`
 * wires them together with fallbacks and never throws.
 */

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export const SOURCES = {
  milli: "https://milli.gold/api/v1/public/milli-price/external",
  wallgold: "https://api.wallgold.ir/api/v1/markets",
  tgju: "https://call4.tgju.org/ajax.json",
  nobitex: "https://apiv2.nobitex.ir/market/stats?srcCurrency=btc,usdt&dstCurrency=rls",
  wallex: "https://api.wallex.ir/v1/markets",
} as const;

export const SOURCE_LABELS: Record<string, string> = {
  milli: "میلی",
  wallgold: "وال‌گلد",
  tgju: "TGJU",
  nobitex: "نوبیتکس",
  wallex: "والکس",
  "tgju-history": "آرشیو TGJU",
  "nobitex-history": "آرشیو نوبیتکس",
};

const TGJU_COIN_KEYS: Record<Exclude<PriceSymbol, "btc" | "usdt" | "gold18">, string> = {
  coin_emami: "sekee",
  coin_bahar: "sekeb",
  coin_nim: "nim",
  coin_rob: "rob",
  coin_gerami: "gerami",
};

function positiveInt(n: unknown): number | null {
  const v = typeof n === "string" ? Number(n.replace(/,/g, "")) : Number(n);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
}

/** Milli: `data.price18` is Rial per milligram of 18k → Toman per gram = ×1000 ÷ 10. */
export function milliToman(payload: unknown): number | null {
  const p = (payload as { data?: { price18?: unknown } })?.data?.price18;
  const v = Number(p);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null;
}

/** Wallgold: market `GLD_18C_750TMN` quotes Toman per gram. */
export function wallgoldToman(payload: unknown): number | null {
  const list = (payload as { result?: { symbol?: string; marketCap?: { lastPrice?: unknown } }[] })
    ?.result;
  const m = Array.isArray(list) ? list.find((x) => x.symbol === "GLD_18C_750TMN") : undefined;
  return positiveInt(m?.marketCap?.lastPrice);
}

/** TGJU: `current[key].p` is a comma-grouped Rial string. */
export function tgjuToman(payload: unknown, key: string): number | null {
  const entry = (payload as { current?: Record<string, { p?: unknown }> })?.current?.[key];
  const rial = positiveInt(entry?.p);
  return rial ? Math.round(rial / 10) : null;
}

/** Nobitex: `stats["btc-rls"].latest` in Rial. */
export function nobitexToman(payload: unknown, pair: string): number | null {
  const s = (payload as { stats?: Record<string, { latest?: unknown }> })?.stats?.[pair];
  const rial = positiveInt(s?.latest);
  return rial ? Math.round(rial / 10) : null;
}

/** Wallex: `result.symbols.BTCTMN.stats.lastPrice` in Toman. */
export function wallexToman(payload: unknown, symbol: string): number | null {
  const s = (payload as { result?: { symbols?: Record<string, { stats?: { lastPrice?: unknown } }> } })
    ?.result?.symbols?.[symbol];
  return positiveInt(s?.stats?.lastPrice);
}

export async function fetchJson(
  fetchImpl: FetchLike,
  url: string,
  timeoutMs = 8000,
): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: ctrl.signal,
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (Mandeh)" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export type FetchResult = { quotes: QuoteMap; errors: string[] };

type Attempt = { source: string; url: string; pick: (payload: unknown) => Partial<Record<PriceSymbol, number | null>> };

/** Try sources in order until every wanted symbol has a price; one request per source. */
async function tryInOrder(
  fetchImpl: FetchLike,
  attempts: Attempt[],
  wanted: PriceSymbol[],
  out: QuoteMap,
  errors: string[],
  at: string,
) {
  for (const a of attempts) {
    if (wanted.every((s) => out[s])) return;
    try {
      const payload = await fetchJson(fetchImpl, a.url);
      const picked = a.pick(payload);
      for (const s of wanted) {
        const price = picked[s];
        if (!out[s] && price) out[s] = { price, source: a.source, at };
      }
    } catch (err) {
      errors.push(`${a.source}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

export async function fetchAllQuotes(
  fetchImpl: FetchLike = fetch,
  now: Date = new Date(),
): Promise<FetchResult> {
  const at = now.toISOString();
  const quotes: QuoteMap = {};
  const errors: string[] = [];
  let tgjuPayload: unknown;
  const tgju = async () => (tgjuPayload ??= await fetchJson(fetchImpl, SOURCES.tgju));

  await Promise.all([
    tryInOrder(
      fetchImpl,
      [
        { source: "milli", url: SOURCES.milli, pick: (p) => ({ gold18: milliToman(p) }) },
        { source: "wallgold", url: SOURCES.wallgold, pick: (p) => ({ gold18: wallgoldToman(p) }) },
      ],
      ["gold18"],
      quotes,
      errors,
      at,
    ),
    tryInOrder(
      fetchImpl,
      [
        {
          source: "nobitex",
          url: SOURCES.nobitex,
          pick: (p) => ({ btc: nobitexToman(p, "btc-rls"), usdt: nobitexToman(p, "usdt-rls") }),
        },
        {
          source: "wallex",
          url: SOURCES.wallex,
          pick: (p) => ({ btc: wallexToman(p, "BTCTMN"), usdt: wallexToman(p, "USDTTMN") }),
        },
      ],
      ["btc", "usdt"],
      quotes,
      errors,
      at,
    ),
    (async () => {
      try {
        const p = await tgju();
        for (const [sym, key] of Object.entries(TGJU_COIN_KEYS) as [PriceSymbol, string][]) {
          const price = tgjuToman(p, key);
          if (price) quotes[sym] = { price, source: "tgju", at };
        }
      } catch (err) {
        errors.push(`tgju: ${err instanceof Error ? err.message : String(err)}`);
      }
    })(),
  ]);

  // Last-resort gold fallback: TGJU 18k reference rate.
  if (!quotes.gold18) {
    try {
      const price = tgjuToman(await tgju(), "geram18");
      if (price) quotes.gold18 = { price, source: "tgju", at };
    } catch {
      /* already reported */
    }
  }

  return { quotes, errors };
}

// ---------- history (backfill) ----------

export const HISTORY_SOURCES = {
  iranMarket: (symbol: string) =>
    `https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/history/${symbol}.json`,
  iranMarketMirror: (symbol: string) =>
    `https://cdn.jsdelivr.net/gh/iran-market/iran-market.github.io@main/data/history/${symbol}.json`,
  nobitexBtc: (fromSec: number, toSec: number) =>
    `https://apiv2.nobitex.ir/market/udf/history?symbol=BTCIRT&resolution=D&from=${fromSec}&to=${toSec}`,
} as const;

export const IRAN_MARKET_SYMBOLS: Record<Exclude<PriceSymbol, "btc">, string> = {
  gold18: "GOLD_18K_IRR",
  coin_emami: "COIN_EMAMI_IRR",
  coin_bahar: "COIN_BAHAR_IRR",
  coin_nim: "COIN_HALF_IRR",
  coin_rob: "COIN_QUARTER_IRR",
  coin_gerami: "COIN_GRAMI_IRR",
  usdt: "USDT_IRR",
};

export type HistoryRow = { date: string; price: number };

/** iran-market daily file → Toman closes keyed by Tehran date (files are already in Toman). */
export function parseIranMarketHistory(payload: unknown, fromDate: string): HistoryRow[] {
  const rows = (payload as { data?: { t_tehran?: string; close?: unknown }[] })?.data;
  if (!Array.isArray(rows)) return [];
  const out: HistoryRow[] = [];
  for (const r of rows) {
    const date = typeof r.t_tehran === "string" ? r.t_tehran.slice(0, 10) : null;
    const price = positiveInt(r.close);
    if (date && price && date >= fromDate) out.push({ date, price });
  }
  return out;
}

/** Nobitex UDF daily candles for BTCIRT (already Toman) → closes keyed by Tehran date. */
export function parseNobitexHistory(payload: unknown, fromDate: string): HistoryRow[] {
  const p = payload as { s?: string; t?: number[]; c?: number[] };
  if (p?.s !== "ok" || !Array.isArray(p.t) || !Array.isArray(p.c)) return [];
  const out: HistoryRow[] = [];
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" });
  p.t.forEach((sec, i) => {
    const date = fmt.format(new Date(sec * 1000));
    const price = positiveInt(p.c![i]);
    if (price && date >= fromDate) out.push({ date, price });
  });
  return out;
}

/** BTC in Toman for days Nobitex lacks: BTC/USD × USDT/Toman from iran-market. */
export function deriveBtcToman(btcUsd: HistoryRow[], usdtToman: HistoryRow[]): HistoryRow[] {
  const usdt = new Map(usdtToman.map((r) => [r.date, r.price]));
  const out: HistoryRow[] = [];
  for (const r of btcUsd) {
    const u = usdt.get(r.date);
    if (u) out.push({ date: r.date, price: Math.round(r.price * u) });
  }
  return out;
}

/** iran-market BTC_USD closes are USD with decimals; keep them as float dollars. */
export function parseIranMarketUsdHistory(payload: unknown, fromDate: string): HistoryRow[] {
  const rows = (payload as { data?: { t_tehran?: string; close?: unknown }[] })?.data;
  if (!Array.isArray(rows)) return [];
  const out: HistoryRow[] = [];
  for (const r of rows) {
    const date = typeof r.t_tehran === "string" ? r.t_tehran.slice(0, 10) : null;
    const price = Number(r.close);
    if (date && Number.isFinite(price) && price > 0 && date >= fromDate) out.push({ date, price });
  }
  return out;
}
