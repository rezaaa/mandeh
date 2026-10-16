import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDigest,
  parsePushHour,
  selectDigestItems,
  shouldSendDigest,
  tehranClock,
} from "../lib/push-digest.ts";

const item = (title, days, amount = null) => ({ title, days, amount });

test("digest only includes overdue, today and the 1/3/7-day checkpoints", () => {
  const feed = [item("a", -2), item("b", 0), item("c", 1), item("d", 2), item("e", 3), item("f", 5), item("g", 7)];
  assert.deepEqual(selectDigestItems(feed).map((i) => i.title), ["a", "b", "c", "e", "g"]);
});

test("digest is null when nothing needs attention", () => {
  assert.equal(buildDigest([], "2026-10-17"), null);
  assert.equal(buildDigest([item("x", 2), item("y", 6)], "2026-10-17"), null);
});

test("digest summarises counts in the title and lists items with amounts", () => {
  const digest = buildDigest(
    [item("قسط ۱", 1, 20_000_000), item("چک ۱۲", -3, 5_000_000), item("بیمه", 0)],
    "2026-10-17",
  );
  assert.equal(digest.title, "۱ مورد معوق، ۱ سررسید امروز، ۱ سررسید نزدیک");
  const lines = digest.body.split("\n");
  assert.equal(lines.length, 3);
  assert.match(lines[0], /چک ۱۲ — ۳ روز گذشته — .*تومان/);
  assert.match(lines[1], /بیمه — امروز$/);
  assert.match(lines[2], /قسط ۱ — فردا — .*تومان/);
  assert.equal(digest.url, "/reminders");
  assert.equal(digest.tag, "mandeh-digest-2026-10-17");
});

test("digest truncates to four lines plus a remainder", () => {
  const feed = Array.from({ length: 7 }, (_, i) => item(`m${i}`, 0));
  const lines = buildDigest(feed, "2026-10-17").body.split("\n");
  assert.equal(lines.length, 5);
  assert.equal(lines[4], "و ۳ مورد دیگر…");
});

test("tehranClock reports the Asia/Tehran date and 24h hour", () => {
  // 2026-10-16T21:30Z is 2026-10-17 01:00 in Tehran (UTC+3:30)
  assert.deepEqual(tehranClock(new Date("2026-10-16T21:30:00Z")), { date: "2026-10-17", hour: 1 });
  assert.deepEqual(tehranClock(new Date("2026-10-17T04:30:00Z")), { date: "2026-10-17", hour: 8 });
});

test("shouldSendDigest fires once per day at or after the send hour", () => {
  assert.equal(shouldSendDigest({ date: "2026-10-17", hour: 7 }, null, 8), false);
  assert.equal(shouldSendDigest({ date: "2026-10-17", hour: 8 }, null, 8), true);
  assert.equal(shouldSendDigest({ date: "2026-10-17", hour: 15 }, "2026-10-16", 8), true);
  assert.equal(shouldSendDigest({ date: "2026-10-17", hour: 15 }, "2026-10-17", 8), false);
});

test("parsePushHour falls back to 8 for invalid values", () => {
  assert.equal(parsePushHour("6"), 6);
  assert.equal(parsePushHour("0"), 0);
  assert.equal(parsePushHour("23"), 23);
  assert.equal(parsePushHour("24"), 8);
  assert.equal(parsePushHour(""), 8);
  assert.equal(parsePushHour(undefined), 8);
  assert.equal(parsePushHour("abc"), 8);
});
