export type LoanPreset = {
  id: string;
  label: string;
  description: string;
  title?: string;
  values: {
    installmentCount?: number;
    interestRate?: number;
    dueDay?: number;
    firstInstallmentAtStart?: boolean;
    annualFee?: number;
    annualFeeJMonth?: "start" | number;
  };
};

export const LOAN_PRESETS: LoanPreset[] = [
  {
    id: "marriage",
    label: "وام ازدواج",
    description: "۱۲۰ ماهه، قرض‌الحسنه، کارمزد سالانه در ماه دریافت",
    title: "وام ازدواج",
    values: {
      installmentCount: 120,
      interestRate: 0,
      dueDay: 31,
      firstInstallmentAtStart: false,
      annualFee: 4,
      annualFeeJMonth: "start",
    },
  },
  {
    id: "four-part",
    label: "۴ قسطه",
    description: "قسط اول ابتدای دوره، بقیه پایان ماه",
    title: "خرید ۴ قسطه",
    values: {
      installmentCount: 4,
      interestRate: 0,
      dueDay: 31,
      firstInstallmentAtStart: true,
      annualFee: 0,
    },
  },
  {
    id: "bank",
    label: "بانکی",
    description: "اقساط از ماه بعد، بدون کارمزد سالانه؛ مدت و نرخ سود را وارد کنید.",
    title: "وام بانکی",
    values: {
      dueDay: 31,
      firstInstallmentAtStart: false,
      annualFee: 0,
    },
  },
  {
    id: "qard",
    label: "قرض‌الحسنه",
    description: "بدون سود و کارمزد سالانه؛ مدت وام را وارد کنید.",
    title: "وام قرض‌الحسنه",
    values: {
      interestRate: 0,
      dueDay: 31,
      firstInstallmentAtStart: false,
      annualFee: 0,
    },
  },
];

export type LoanPresetFields = {
  title: string;
  installmentCount: number;
  interestRate: number;
  dueDay: number;
  firstInstallmentAtStart: boolean;
  annualFee: number;
  annualFeeJMonth: number;
  startJMonth: number;
};

/** Preserve custom titles and inputs which the preset deliberately leaves open. */
export function resolveLoanPreset(preset: LoanPreset, current: LoanPresetFields): LoanPresetFields {
  const canReplaceTitle = !current.title.trim() || LOAN_PRESETS.some(
    (candidate) => candidate.title === current.title,
  );
  return {
    ...current,
    title: canReplaceTitle ? (preset.title ?? current.title) : current.title,
    installmentCount: preset.values.installmentCount ?? current.installmentCount,
    interestRate: preset.values.interestRate ?? current.interestRate,
    dueDay: preset.values.dueDay ?? current.dueDay,
    firstInstallmentAtStart: preset.values.firstInstallmentAtStart ?? current.firstInstallmentAtStart,
    annualFee: preset.values.annualFee ?? current.annualFee,
    annualFeeJMonth: preset.values.annualFeeJMonth === "start"
      ? current.startJMonth
      : (preset.values.annualFeeJMonth ?? current.annualFeeJMonth),
  };
}

export function loanPresetMatches(preset: LoanPreset, current: LoanPresetFields) {
  const resolved = resolveLoanPreset(preset, current);
  return (Object.keys(preset.values) as (keyof LoanPreset["values"])[]).every(
    (key) => current[key] === resolved[key],
  );
}
