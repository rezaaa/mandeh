import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildInstallmentAmounts,
  buildMonthlySlots,
  calculateInstallmentAmount,
  calculateInterestRate,
} from "../lib/loan-calculations.ts";

const loan = {
  totalMonths: 15,
  startJYear: 1405,
  startJMonth: 7,
  firstInstallmentAtStart: false,
  annualFee: 4,
  annualFeeJMonth: 7,
};

test("300 million over 15 months stays 20 million with two annual fees", () => {
  const slots = buildMonthlySlots(loan);
  const repayments = slots.filter((slot) => !slot.isAnnualFee);
  assert.equal(repayments.length, 15);
  assert.deepEqual(repayments.map((slot) => slot.monthOffset), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.deepEqual(slots.filter((slot) => slot.isAnnualFee).map((slot) => slot.monthOffset), [0, 12]);
  assert.equal(calculateInstallmentAmount(300_000_000, 15, 0), 20_000_000);
  const amounts = buildInstallmentAmounts(300_000_000, repayments.length, 0, 0, "payment");
  assert.deepEqual(amounts, Array(15).fill(20_000_000));
  assert.equal(calculateInterestRate(300_000_000, 15, 20_000_000), 0);
});

test("fee month and first-payment timing never change the repayment count", () => {
  for (const startJMonth of [1, 7, 12]) {
    for (const annualFeeJMonth of [1, 7, 12]) {
      for (const firstInstallmentAtStart of [false, true]) {
        for (const totalMonths of [1, 4, 15, 120, 480]) {
          const slots = buildMonthlySlots({ ...loan, startJMonth, annualFeeJMonth, firstInstallmentAtStart, totalMonths });
          const payments = slots.filter((slot) => !slot.isAnnualFee);
          assert.equal(payments.length, totalMonths);
          assert.equal(payments[0].monthOffset, firstInstallmentAtStart ? 0 : 1);
          assert.equal(payments.at(-1).monthOffset, totalMonths - (firstInstallmentAtStart ? 1 : 0));
        }
      }
    }
  }
});

test("an upfront installment remains present when a fee is due in the same month", () => {
  const slots = buildMonthlySlots({ ...loan, totalMonths: 1, firstInstallmentAtStart: true });
  assert.deepEqual(slots, [
    { monthOffset: 0, isAnnualFee: true, isFirstInstallment: false },
    { monthOffset: 0, isAnnualFee: false, isFirstInstallment: true },
  ]);
});

test("no-fee loans have only regular installments and exact zero-interest totals", () => {
  for (const annualFee of [0, 4]) {
    const slots = buildMonthlySlots({ ...loan, annualFee, annualFeeJMonth: null });
    assert.equal(slots.length, 15);
    assert.equal(slots.some((slot) => slot.isAnnualFee), false);
  }
  const amounts = buildInstallmentAmounts(100, 3, 0, 0, "payment");
  assert.equal(amounts.reduce((sum, amount) => sum + amount, 0), 100);
  assert.ok(Math.max(...amounts) - Math.min(...amounts) <= 1);
});

test("interest-bearing loans and manually supplied payments use the same repayment count", () => {
  const preview = calculateInstallmentAmount(300_000_000, 15, 18);
  assert.ok(preview > 20_000_000);
  assert.deepEqual(buildInstallmentAmounts(300_000_000, 15, 0, 18, "payment"), Array(15).fill(preview));
  assert.equal(calculateInterestRate(300_000_000, 15, preview), 18);
  assert.deepEqual(buildInstallmentAmounts(300_000_000, 15, 21_000_000, 0, "submitted"), Array(15).fill(21_000_000));
});
