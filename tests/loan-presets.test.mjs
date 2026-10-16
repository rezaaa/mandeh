import assert from "node:assert/strict";
import { test } from "node:test";
import { LOAN_PRESETS, loanPresetMatches, resolveLoanPreset } from "../lib/loan-presets.ts";
import { buildMonthlySlots, calculateInstallmentAmount } from "../lib/loan-calculations.ts";

const initial = {
  title: "", installmentCount: 15, interestRate: 18, dueDay: 5,
  firstInstallmentAtStart: false, annualFee: 0, annualFeeJMonth: 1, startJMonth: 7,
};
const preset = (id) => LOAN_PRESETS.find((item) => item.id === id);

test("every preset fills a title, applies its settings, and produces a full schedule", () => {
  for (const item of LOAN_PRESETS) {
    const next = resolveLoanPreset(item, initial);
    assert.ok(next.title);
    assert.equal(loanPresetMatches(item, next), true);
    const amount = calculateInstallmentAmount(300_000_000, next.installmentCount, next.interestRate);
    assert.ok(amount > 0);
    const slots = buildMonthlySlots({ ...next, totalMonths: next.installmentCount, startJYear: 1405 });
    assert.equal(slots.filter((slot) => !slot.isAnnualFee).length, next.installmentCount);
  }
});

test("marriage and four-part presets set their exact counts and calculated amounts", () => {
  const marriage = resolveLoanPreset(preset("marriage"), initial);
  assert.equal(marriage.installmentCount, 120);
  assert.equal(marriage.interestRate, 0);
  assert.equal(marriage.annualFee, 4);
  assert.equal(marriage.annualFeeJMonth, 7);
  assert.equal(marriage.firstInstallmentAtStart, false);
  assert.equal(calculateInstallmentAmount(300_000_000, marriage.installmentCount, marriage.interestRate), 2_500_000);

  const fourPart = resolveLoanPreset(preset("four-part"), marriage);
  assert.equal(fourPart.title, "خرید ۴ قسطه");
  assert.equal(fourPart.installmentCount, 4);
  assert.equal(fourPart.firstInstallmentAtStart, true);
  assert.equal(fourPart.annualFee, 0);
  assert.equal(calculateInstallmentAmount(300_000_000, fourPart.installmentCount, fourPart.interestRate), 75_000_000);
});

test("bank preserves user-entered term and rate while resetting fee and upfront payment", () => {
  const bank = resolveLoanPreset(preset("bank"), { ...initial, annualFee: 4, firstInstallmentAtStart: true });
  assert.equal(bank.installmentCount, 15);
  assert.equal(bank.interestRate, 18);
  assert.equal(bank.annualFee, 0);
  assert.equal(bank.firstInstallmentAtStart, false);
  assert.equal(bank.dueDay, 31);
});

test("qard keeps the term and clears interest and any previous annual fee", () => {
  const qard = resolveLoanPreset(preset("qard"), { ...initial, annualFee: 4 });
  assert.equal(qard.installmentCount, 15);
  assert.equal(qard.interestRate, 0);
  assert.equal(qard.annualFee, 0);
  assert.equal(calculateInstallmentAmount(300_000_000, qard.installmentCount, qard.interestRate), 20_000_000);
  const slots = buildMonthlySlots({ ...qard, totalMonths: qard.installmentCount, startJYear: 1405 });
  assert.equal(slots.length, 15);
  assert.equal(slots.some((slot) => slot.isAnnualFee), false);
});

test("switching presets updates generated titles but preserves custom titles", () => {
  let current = initial;
  for (const item of LOAN_PRESETS) {
    current = resolveLoanPreset(item, current);
    assert.equal(current.title, item.title);
    assert.equal(resolveLoanPreset(item, { ...initial, title: "وام خرید خودرو" }).title, "وام خرید خودرو");
  }
});

test("manual changes mark preset settings as customized and reapplying restores them", () => {
  const marriage = preset("marriage");
  const applied = resolveLoanPreset(marriage, initial);
  const edited = { ...applied, installmentCount: 15 };
  assert.equal(loanPresetMatches(marriage, edited), false);
  assert.equal(loanPresetMatches(marriage, resolveLoanPreset(marriage, edited)), true);
});
