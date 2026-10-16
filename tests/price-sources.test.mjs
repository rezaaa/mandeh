import assert from "node:assert/strict";
import { test } from "node:test";
import {
  SOURCES,
  deriveBtcToman,
  fetchAllQuotes,
  milliToman,
  nobitexToman,
  parseIranMarketHistory,
  parseNobitexHistory,
  tgjuToman,
  wallexToman,
  wallgoldToman,
} from "../lib/price-sources.ts";

const milli = { code: 0, data: { price18: 259410, date: "2026-10-17T01:05:00" } };
const wallgold = { result: [{ symbol: "GLD_18C_750TMN", marketCap: { lastPrice: "25987000" } }, { symbol: "SLV_925TMN", marketCap: { lastPrice: "466000" } }] };
const tgju = { current: { geram18: { p: "262,551,000" }, sekee: { p: "2,699,200,000" }, nim: { p: "1,420,500,000" } } };
const nobitex = { status: "ok", stats: { "btc-rls": { latest: "216295663480" }, "usdt-rls": { latest: "2658500" } } };
const wallex = { result: { symbols: { BTCTMN: { stats: { lastPrice: "21567664150.0000" } }, USDTTMN: { stats: { lastPrice: "264200.0" } } } } };

test("normalisers return whole Toman", () => {
  assert.equal(milliToman(milli), 25_941_000); // rial/mg → toman/g
  assert.equal(wallgoldToman(wallgold), 25_987_000);
  assert.equal(tgjuToman(tgju, "geram18"), 26_255_100);
  assert.equal(tgjuToman(tgju, "sekee"), 269_920_000);
  assert.equal(tgjuToman(tgju, "rob"), null);
  assert.equal(nobitexToman(nobitex, "btc-rls"), 21_629_566_348);
  assert.equal(nobitexToman(nobitex, "usdt-rls"), 265_850);
  assert.equal(wallexToman(wallex, "BTCTMN"), 21_567_664_150);
  assert.equal(milliToman({}), null);
  assert.equal(wallgoldToman({ result: [] }), null);
});

function fakeFetch(routes) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const r = routes[url];
    if (r === undefined) throw new Error("network down");
    if (typeof r === "number") return new Response("", { status: r });
    return new Response(JSON.stringify(r), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { impl, calls };
}

test("fetchAllQuotes uses primaries and one TGJU request for coins", async () => {
  const { impl, calls } = fakeFetch({
    [SOURCES.milli]: milli,
    [SOURCES.nobitex]: nobitex,
    [SOURCES.tgju]: tgju,
  });
  const { quotes, errors } = await fetchAllQuotes(impl, new Date("2026-10-17T10:00:00Z"));
  assert.deepEqual(errors, []);
  assert.equal(quotes.gold18.price, 25_941_000);
  assert.equal(quotes.gold18.source, "milli");
  assert.equal(quotes.btc.source, "nobitex");
  assert.equal(quotes.usdt.price, 265_850);
  assert.equal(quotes.coin_emami.price, 269_920_000);
  assert.equal(quotes.coin_nim.source, "tgju");
  assert.equal(quotes.coin_rob, undefined);
  assert.ok(!calls.includes(SOURCES.wallgold));
  assert.ok(!calls.includes(SOURCES.wallex));
  assert.equal(calls.filter((u) => u === SOURCES.tgju).length, 1);
});

test("fetchAllQuotes falls back to Wallgold / Wallex / TGJU gold", async () => {
  const { impl } = fakeFetch({
    [SOURCES.milli]: 500,
    [SOURCES.wallgold]: wallgold,
    [SOURCES.nobitex]: 503,
    [SOURCES.wallex]: wallex,
    [SOURCES.tgju]: tgju,
  });
  const { quotes, errors } = await fetchAllQuotes(impl);
  assert.equal(quotes.gold18.source, "wallgold");
  assert.equal(quotes.btc.source, "wallex");
  assert.equal(quotes.usdt.price, 264_200);
  assert.equal(errors.length, 2);

  const all = fakeFetch({ [SOURCES.tgju]: tgju });
  const r = await fetchAllQuotes(all.impl);
  assert.equal(r.quotes.gold18.source, "tgju");
  assert.equal(r.quotes.gold18.price, 26_255_100);
  assert.equal(r.quotes.btc, undefined);
});

test("history parsers keep Tehran dates and Toman", () => {
  const im = { data: [
    { t_tehran: "2026-10-14T00:00:00+03:30", close: 26038800 },
    { t_tehran: "2026-10-15T00:00:00+03:30", close: 26255100 },
    { t_tehran: "2020-01-01T00:00:00+03:30", close: 1 },
  ] };
  assert.deepEqual(parseIranMarketHistory(im, "2026-01-01"), [
    { date: "2026-10-14", price: 26038800 },
    { date: "2026-10-15", price: 26255100 },
  ]);
  const nb = { s: "ok", t: [1792096200], c: [21562521010.0] }; // BTCIRT is Toman; 2026-10-15 20:30Z → 16 Oct Tehran
  assert.deepEqual(parseNobitexHistory(nb, "2026-01-01"), [{ date: "2026-10-16", price: 21562521010 }]);
  assert.deepEqual(parseNobitexHistory({ s: "no_data" }, "2026-01-01"), []);
  assert.deepEqual(
    deriveBtcToman([{ date: "2026-10-15", price: 81752.52 }, { date: "2026-10-16", price: 80000 }], [{ date: "2026-10-15", price: 266196 }]),
    [{ date: "2026-10-15", price: Math.round(81752.52 * 266196) }],
  );
});
