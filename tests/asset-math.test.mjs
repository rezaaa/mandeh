import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COIN_GOLD_18K_EQUIVALENT,
  assetValue,
  buildValueSeries,
  dateRange,
  forwardFill,
  parseDecimal,
  priceSymbolFor,
  seriesChange,
  unitPrice,
  usesWeightFallback,
} from "../lib/asset-math.ts";

const prices = { gold18: 26_000_000, coin_emami: 270_000_000, btc: 21_600_000_000, usdt: 265_000 };

test("price symbol follows kind and gold form", () => {
  assert.equal(priceSymbolFor({ kind: "gold", goldForm: "melted" }), "gold18");
  assert.equal(priceSymbolFor({ kind: "gold", goldForm: "jewelry" }), "gold18");
  assert.equal(priceSymbolFor({ kind: "gold", goldForm: "coin_nim" }), "coin_nim");
  assert.equal(priceSymbolFor({ kind: "btc", goldForm: null }), "btc");
  assert.equal(priceSymbolFor({ kind: "usdt", goldForm: null }), "usdt");
});

test("jewelry is scaled by karat; melted 18k is the gram price", () => {
  const melted = { kind: "gold", goldForm: "melted", quantity: 2.5, karat: 18 };
  assert.equal(unitPrice(melted, prices), 26_000_000);
  assert.equal(assetValue(melted, prices), 65_000_000);
  const bangle21 = { kind: "gold", goldForm: "jewelry", quantity: 10, karat: 21 };
  assert.equal(assetValue(bangle21, prices), Math.round(26_000_000 * (21 / 18) * 10));
});

test("coins use the market quote, else gold content × 18k price", () => {
  const emami = { kind: "gold", goldForm: "coin_emami", quantity: 2, karat: null };
  assert.equal(assetValue(emami, prices), 540_000_000);
  assert.equal(usesWeightFallback(emami, prices), false);
  const nim = { kind: "gold", goldForm: "coin_nim", quantity: 1, karat: null };
  assert.equal(usesWeightFallback(nim, prices), true);
  assert.equal(assetValue(nim, prices), Math.round(26_000_000 * COIN_GOLD_18K_EQUIVALENT.coin_nim));
  assert.ok(Math.abs(COIN_GOLD_18K_EQUIVALENT.coin_emami - 9.7596) < 1e-6);
});

test("crypto values and missing prices", () => {
  assert.equal(assetValue({ kind: "btc", goldForm: null, quantity: 0.05, karat: null }, prices), 1_080_000_000);
  assert.equal(assetValue({ kind: "usdt", goldForm: null, quantity: 1500, karat: null }, prices), 397_500_000);
  assert.equal(assetValue({ kind: "btc", goldForm: null, quantity: 1, karat: null }, {}), null);
  assert.equal(assetValue({ kind: "gold", goldForm: "coin_rob", quantity: 1, karat: null }, {}), null);
});

test("parseDecimal accepts Persian digits and separators", () => {
  assert.equal(parseDecimal("۱۲٫۵"), 12.5);
  assert.equal(parseDecimal("3/25"), 3.25);
  assert.equal(parseDecimal("0.00123"), 0.00123);
  assert.equal(parseDecimal("1,500"), 1500);
  assert.equal(parseDecimal("abc"), 0);
});

test("forwardFill carries the last known price and leaves early days empty", () => {
  const dates = dateRange("2026-01-05", 5); // 01..05
  assert.deepEqual(dates, ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04", "2026-01-05"]);
  const filled = forwardFill(
    [{ date: "2026-01-04", price: 40 }, { date: "2026-01-02", price: 20 }],
    dates,
  );
  assert.deepEqual(filled, [null, 20, 20, 40, 40]);
});

test("buildValueSeries respects purchase date and sums the total", () => {
  const dates = dateRange("2026-01-04", 4);
  const history = {
    gold18: [{ date: "2026-01-01", price: 100 }, { date: "2026-01-03", price: 110 }],
    usdt: [{ date: "2026-01-02", price: 10 }],
  };
  const assets = [
    { id: 1, kind: "gold", goldForm: "melted", quantity: 2, karat: 18, purchaseDate: null },
    { id: 2, kind: "usdt", goldForm: null, quantity: 5, karat: null, purchaseDate: "2026-01-03" },
    { id: 3, kind: "gold", goldForm: "coin_emami", quantity: 1, karat: null, purchaseDate: null },
  ];
  const { total, perAsset } = buildValueSeries(assets, history, dates);
  assert.deepEqual(perAsset[1].map((p) => p.value), [200, 200, 220, 220]);
  assert.deepEqual(perAsset[2].map((p) => [p.date, p.value]), [["2026-01-03", 50], ["2026-01-04", 50]]);
  // coin has no quote → weight fallback from gold18
  const eq = COIN_GOLD_18K_EQUIVALENT.coin_emami;
  assert.deepEqual(perAsset[3].map((p) => p.value), [Math.round(100 * eq), Math.round(100 * eq), Math.round(110 * eq), Math.round(110 * eq)]);
  assert.deepEqual(total.map((p) => p.value), [
    200 + Math.round(100 * eq),
    200 + Math.round(100 * eq),
    220 + 50 + Math.round(110 * eq),
    220 + 50 + Math.round(110 * eq),
  ]);
  assert.deepEqual(seriesChange([{ date: "a", value: 100 }, { date: "b", value: 125 }]), { abs: 25, pct: 25 });
  assert.equal(seriesChange([{ date: "a", value: 100 }]), null);
});
