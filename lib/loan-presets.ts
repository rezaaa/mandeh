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
    description: "اقساط از ماه بعد، سررسید آخر ماه",
    values: {
      dueDay: 31,
      firstInstallmentAtStart: false,
      annualFee: 0,
    },
  },
  {
    id: "qard",
    label: "قرض‌الحسنه",
    description: "بدون سود، کارمزد سالانه ۴٪",
    values: {
      interestRate: 0,
      dueDay: 31,
      firstInstallmentAtStart: false,
      annualFee: 4,
      annualFeeJMonth: "start",
    },
  },
];
