import "server-only";
import { asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  appState,
  assets,
  priceSnapshots,
  type Asset,
  type PriceSymbol,
} from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { addDaysISO, todayISO } from "./jalali";
import {
  CHART_RANGES,
  assetValue,
  buildValueSeries,
  dateRange,
  quotesToPrices,
  unitPrice,
  usesWeightFallback,
  type ChartRangeKey,
  type HistoryMap,
  type QuoteMap,
  type SeriesPoint,
} from "./asset-math";
import {
  HISTORY_SOURCES,
  IRAN_MARKET_SYMBOLS,
  deriveBtcToman,
  fetchAllQuotes,
  fetchJson,
  parseIranMarketHistory,
  parseIranMarketUsdHistory,
  parseNobitexHistory,
  type FetchLike,
  type HistoryRow,
} from "./price-sources";

const QUOTES_KEY = "asset_quotes";
const BACKFILL_KEY = "asset_backfill_at";
/** Live quotes are reused for an hour before the feeds are asked again. */
export const QUOTE_TTL_MS = 60 * 60 * 1000;
/** How far back the one-time history backfill reaches. */
export const BACKFILL_DAYS = 730;

export type QuotesState = { fetchedAt: string; quotes: QuoteMap; errors: string[] };

async function getState(key: string): Promise<string | null> {
  const row = await db.query.appState.findFirst({ where: eq(appState.key, key) });
  return row?.value ?? null;
}

async function setState(key: string, value: string): Promise<void> {
  await db
    .insert(appState)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: appState.key, set: { value, updatedAt: new Date() } });
}

export async function readCachedQuotes(): Promise<QuotesState | null> {
  const raw = await getState(QUOTES_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as QuotesState;
  } catch {
    return null;
  }
}

export function quotesAreFresh(state: QuotesState, now: Date = new Date()): boolean {
  return now.getTime() - new Date(state.fetchedAt).getTime() < QUOTE_TTL_MS;
}

/** Write today's price per symbol (last write of the day wins). */
export async function recordSnapshots(quotes: QuoteMap, date: string = todayISO()): Promise<void> {
  const rows = (Object.entries(quotes) as [PriceSymbol, QuoteMap[PriceSymbol]][])
    .filter(([, q]) => q && q.price > 0)
    .map(([symbol, q]) => ({ symbol, date, price: q!.price, source: q!.source, fetchedAt: new Date() }));
  if (!rows.length) return;
  await db
    .insert(priceSnapshots)
    .values(rows)
    .onConflictDoUpdate({
      target: [priceSnapshots.symbol, priceSnapshots.date],
      set: {
        price: sql`excluded.price`,
        source: sql`excluded.source`,
        fetchedAt: sql`excluded.fetched_at`,
      },
    });
}

/**
 * Current quotes: served from the 1-hour cache, otherwise refetched. Symbols a feed
 * failed to deliver keep their previous quote (its `at` shows how old it is).
 */
export async function getQuotes(opts: { force?: boolean } = {}): Promise<QuotesState> {
  const cached = await readCachedQuotes();
  const now = new Date();
  if (cached && !opts.force && quotesAreFresh(cached, now)) return cached;

  const fresh = await fetchAllQuotes(fetch, now);
  const state: QuotesState = {
    fetchedAt: now.toISOString(),
    quotes: { ...(cached?.quotes ?? {}), ...fresh.quotes },
    errors: fresh.errors,
  };
  await setState(QUOTES_KEY, JSON.stringify(state));
  if (Object.keys(fresh.quotes).length) await recordSnapshots(fresh.quotes, todayISO());
  if (fresh.errors.length) console.warn("[assets] price feed errors:", fresh.errors.join(" | "));
  return state;
}

/** Daily prices from `fromDate` on (plus a 45-day lead-in so forward-fill has a start). */
export async function getPriceHistory(fromDate: string): Promise<HistoryMap> {
  const rows = await db
    .select({ symbol: priceSnapshots.symbol, date: priceSnapshots.date, price: priceSnapshots.price })
    .from(priceSnapshots)
    .where(gte(priceSnapshots.date, addDaysISO(fromDate, -45)))
    .orderBy(asc(priceSnapshots.date));
  const out: HistoryMap = {};
  for (const r of rows) (out[r.symbol] ??= []).push({ date: r.date, price: r.price });
  return out;
}

async function insertHistory(symbol: PriceSymbol, rows: HistoryRow[], source: string): Promise<number> {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400).map((r) => ({ symbol, date: r.date, price: r.price, source }));
    const res = await db.insert(priceSnapshots).values(chunk).onConflictDoNothing().returning({ id: priceSnapshots.id });
    inserted += res.length;
  }
  return inserted;
}

export async function hasBackfilled(): Promise<boolean> {
  return (await getState(BACKFILL_KEY)) !== null;
}

/**
 * One-time import of daily closes (TGJU via iran-market; BTC from Nobitex, earlier
 * days derived from BTC/USD × USDT) so charts have history from day one.
 * Existing rows are never overwritten.
 */
export async function backfillHistory(
  fetchImpl: FetchLike = fetch,
  days: number = BACKFILL_DAYS,
): Promise<{ inserted: number; errors: string[] }> {
  const today = todayISO();
  const from = addDaysISO(today, -days);
  const errors: string[] = [];
  let inserted = 0;

  const loadIranMarket = async (symbol: string) => {
    try {
      return await fetchJson(fetchImpl, HISTORY_SOURCES.iranMarket(symbol), 30_000);
    } catch {
      return await fetchJson(fetchImpl, HISTORY_SOURCES.iranMarketMirror(symbol), 30_000);
    }
  };

  let usdtRows: HistoryRow[] = [];
  for (const [symbol, file] of Object.entries(IRAN_MARKET_SYMBOLS) as [PriceSymbol, string][]) {
    try {
      const rows = parseIranMarketHistory(await loadIranMarket(file), from);
      if (symbol === "usdt") usdtRows = rows;
      inserted += await insertHistory(symbol, rows, "tgju-history");
    } catch (err) {
      errors.push(`${file}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  let btcRows: HistoryRow[] = [];
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const payload = await fetchJson(
      fetchImpl,
      HISTORY_SOURCES.nobitexBtc(nowSec - days * 86_400, nowSec),
      30_000,
    );
    btcRows = parseNobitexHistory(payload, from);
    inserted += await insertHistory("btc", btcRows, "nobitex-history");
  } catch (err) {
    errors.push(`nobitex history: ${err instanceof Error ? err.message : String(err)}`);
  }
  try {
    const have = new Set(btcRows.map((r) => r.date));
    const usd = parseIranMarketUsdHistory(await loadIranMarket("BTC_USD"), from);
    const derived = deriveBtcToman(usd, usdtRows).filter((r) => !have.has(r.date));
    inserted += await insertHistory("btc", derived, "tgju-history");
  } catch (err) {
    errors.push(`BTC_USD: ${err instanceof Error ? err.message : String(err)}`);
  }

  await setState(BACKFILL_KEY, new Date().toISOString());
  console.log(`[assets] history backfill: ${inserted} rows${errors.length ? `, errors: ${errors.join(" | ")}` : ""}`);
  return { inserted, errors };
}

const globalRef = globalThis as unknown as { __mandehBackfill?: Promise<unknown> };

/** Kick off the backfill once, in the background; safe to call repeatedly. */
export function ensureBackfill(): void {
  if (globalRef.__mandehBackfill) return;
  globalRef.__mandehBackfill = hasBackfilled()
    .then((done) => (done ? null : backfillHistory()))
    .catch((err) => console.error("[assets] backfill failed:", err))
    .finally(() => {
      globalRef.__mandehBackfill = undefined;
    });
}

// ---------- page data ----------

export async function getAssets(): Promise<Asset[]> {
  await requireAuth();
  return db.query.assets.findMany({ orderBy: [desc(assets.createdAt)] });
}

export type ValuedAsset = {
  asset: Asset;
  value: number | null;
  unit: number | null;
  weightFallback: boolean;
  series: SeriesPoint[];
};

export async function getAssetsPageData(rangeKey?: string) {
  await requireAuth();
  const range = CHART_RANGES.find((r) => r.key === rangeKey) ?? CHART_RANGES[1];
  const today = todayISO();
  const dates = dateRange(today, range.days);

  const [list, quotes, history, backfilled] = await Promise.all([
    db.query.assets.findMany({ orderBy: [desc(assets.createdAt)] }),
    getQuotes(),
    getPriceHistory(dates[0]),
    hasBackfilled(),
  ]);
  if (list.length && !backfilled) ensureBackfill();

  // Today's point always reflects the live quotes.
  for (const [sym, q] of Object.entries(quotes.quotes) as [PriceSymbol, QuoteMap[PriceSymbol]][]) {
    if (!q) continue;
    history[sym] = [...(history[sym] ?? []).filter((p) => p.date !== today), { date: today, price: q.price }];
  }

  const prices = quotesToPrices(quotes.quotes);
  const series = buildValueSeries(list, history, dates);
  const valued: ValuedAsset[] = list.map((asset) => ({
    asset,
    value: assetValue(asset, prices),
    unit: unitPrice(asset, prices),
    weightFallback: usesWeightFallback(asset, prices),
    series: series.perAsset[asset.id] ?? [],
  }));

  const total = valued.reduce((s, v) => s + (v.value ?? 0), 0);
  const byKind = { gold: 0, btc: 0, usdt: 0 } as Record<Asset["kind"], number>;
  for (const v of valued) byKind[v.asset.kind] += v.value ?? 0;
  const invested = valued.reduce((s, v) => s + (v.asset.purchasePrice ?? 0), 0);
  const investedValue = valued
    .filter((v) => v.asset.purchasePrice)
    .reduce((s, v) => s + (v.value ?? 0), 0);

  return {
    assets: valued,
    total,
    byKind,
    invested,
    investedValue,
    quotes,
    totalSeries: series.total,
    range: range.key as ChartRangeKey,
    backfilled,
  };
}
