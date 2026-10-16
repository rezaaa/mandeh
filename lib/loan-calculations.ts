export type CalculationMode = "payment" | "rate";
export type ScheduleAmountMode = CalculationMode | "submitted";

/** Annual fees are additional rows, never replacements for monthly repayments. */
export function buildMonthlySlots({
  totalMonths,
  startJMonth,
  firstInstallmentAtStart,
  annualFee,
  annualFeeJMonth,
}: {
  totalMonths: number;
  startJYear: number;
  startJMonth: number;
  firstInstallmentAtStart: boolean;
  annualFee: number;
  annualFeeJMonth: number | null;
}) {
  if (!Number.isInteger(totalMonths) || totalMonths <= 0 || totalMonths > 480) return [];
  const slots: { monthOffset: number; isAnnualFee: boolean; isFirstInstallment: boolean }[] = [];
  const firstPaymentOffset = firstInstallmentAtStart ? 0 : 1;
  const lastPaymentOffset = firstPaymentOffset + totalMonths - 1;

  for (let monthOffset = 0; monthOffset <= lastPaymentOffset; monthOffset++) {
    const jm = ((startJMonth - 1 + monthOffset) % 12) + 1;
    // Fees use the outstanding principal before this month's repayment.
    if (annualFee > 0 && annualFeeJMonth === jm) {
      slots.push({ monthOffset, isAnnualFee: true, isFirstInstallment: false });
    }
    if (monthOffset >= firstPaymentOffset) {
      slots.push({
        monthOffset,
        isAnnualFee: false,
        isFirstInstallment: firstInstallmentAtStart && monthOffset === 0,
      });
    }
  }
  return slots;
}

export function calculateInstallmentAmount(principal: number, paymentCount: number, interestRate: number) {
  if (principal <= 0 || paymentCount <= 0) return 0;
  if (interestRate <= 0) return Math.ceil(principal / paymentCount);
  const monthlyRate = interestRate / 100 / 12;
  const growth = Math.pow(1 + monthlyRate, paymentCount);
  return Math.round((principal * monthlyRate * growth) / (growth - 1));
}

export function buildInstallmentAmounts(
  principal: number,
  paymentCount: number,
  fallbackInstallmentAmount: number,
  interestRate: number,
  calculationMode: ScheduleAmountMode,
) {
  if (
    (calculationMode === "rate" || calculationMode === "submitted") &&
    fallbackInstallmentAmount > 0
  ) {
    return Array.from({ length: paymentCount }, () => fallbackInstallmentAmount);
  }

  if (principal <= 0) {
    return Array.from({ length: paymentCount }, () => fallbackInstallmentAmount);
  }

  if (interestRate > 0) {
    const monthlyInstallment = calculateInstallmentAmount(principal, paymentCount, interestRate);
    return Array.from({ length: paymentCount }, () => monthlyInstallment);
  }

  const base = Math.floor(principal / paymentCount);
  const remainder = principal - base * paymentCount;
  return Array.from({ length: paymentCount }, (_, i) => base + (i < remainder ? 1 : 0));
}

export function calculateInterestRate(
  principal: number,
  paymentCount: number,
  installmentAmount: number,
) {
  if (principal <= 0 || paymentCount <= 0 || installmentAmount <= 0) {
    return 0;
  }
  if (installmentAmount <= principal / paymentCount) return 0;

  let low = 0;
  let high = 1;

  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    const growth = Math.pow(1 + mid, paymentCount);
    const payment = (principal * mid * growth) / (growth - 1);
    if (payment < installmentAmount) low = mid;
    else high = mid;
  }

  return Math.round(high * 12 * 100);
}
