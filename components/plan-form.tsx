"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { createPlan } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { MoneyInput } from "@/components/money-input";
import { NumberInput } from "@/components/number-input";
import { selectCls } from "@/components/jalali-date-fields";
import { J_MONTHS, todayJalali, toFaDigits } from "@/lib/jalali";
import { LOAN_PRESETS, type LoanPreset } from "@/lib/loan-presets";

type CalculationMode = "payment" | "rate";

export function PlanForm() {
  const today = todayJalali();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [calculationMode, setCalculationMode] =
    useState<CalculationMode>("payment");
  const [title, setTitle] = useState("");
  const [principal, setPrincipal] = useState(0);
  const [installmentCount, setInstallmentCount] = useState(0);
  const [installmentAmount, setInstallmentAmount] = useState(0);
  const [interestRate, setInterestRate] = useState(0);
  const [startJYear, setStartJYear] = useState(today.jy);
  const [startJMonth, setStartJMonth] = useState(today.jm);
  const [dueDay, setDueDay] = useState(31);
  const [firstInstallmentAtStart, setFirstInstallmentAtStart] = useState(false);
  const [annualFee, setAnnualFee] = useState(0);
  const [annualFeeJMonth, setAnnualFeeJMonth] = useState(1);
  const years = Array.from({ length: 31 }, (_, i) => today.jy - 5 + i);

  const countPaymentMonths = (
    totalMonths: number,
    nextStartJMonth: number,
    nextFirstInstallmentAtStart: boolean,
    nextAnnualFee: number,
    nextAnnualFeeJMonth: number,
  ) => {
    let rows = 0;
    let payments = 0;
    let monthOffset = 0;

    while (rows < totalMonths) {
      const jm = ((nextStartJMonth - 1 + monthOffset) % 12) + 1;
      const isAnnualFee = nextAnnualFee > 0 && nextAnnualFeeJMonth === jm;
      const isFirstInstallment =
        nextFirstInstallmentAtStart && monthOffset === 0 && !isAnnualFee;
      if (monthOffset > 0 || isAnnualFee || isFirstInstallment) {
        rows++;
        if (!isAnnualFee) payments++;
      }
      monthOffset++;
    }

    return payments;
  };

  const calculateInstallmentAmount = (
    nextPrincipal: number,
    nextCount: number,
    nextInterestRate: number,
    nextStartJMonth = startJMonth,
    nextFirstInstallmentAtStart = firstInstallmentAtStart,
    nextAnnualFee = annualFee,
    nextAnnualFeeJMonth = annualFeeJMonth,
  ) => {
    if (nextPrincipal <= 0 || nextCount <= 0) return 0;
    const paymentCount = countPaymentMonths(
      nextCount,
      nextStartJMonth,
      nextFirstInstallmentAtStart,
      nextAnnualFee,
      nextAnnualFeeJMonth,
    );
    if (paymentCount <= 0) return 0;
    if (nextInterestRate <= 0) return Math.ceil(nextPrincipal / paymentCount);

    const monthlyRate = nextInterestRate / 100 / 12;
    const growth = Math.pow(1 + monthlyRate, paymentCount);
    return Math.round((nextPrincipal * monthlyRate * growth) / (growth - 1));
  };

  const calculateInterestRate = (
    nextPrincipal: number,
    nextCount: number,
    nextInstallmentAmount: number,
    nextStartJMonth = startJMonth,
    nextFirstInstallmentAtStart = firstInstallmentAtStart,
    nextAnnualFee = annualFee,
    nextAnnualFeeJMonth = annualFeeJMonth,
  ) => {
    if (nextPrincipal <= 0 || nextCount <= 0 || nextInstallmentAmount <= 0) {
      return 0;
    }
    const paymentCount = countPaymentMonths(
      nextCount,
      nextStartJMonth,
      nextFirstInstallmentAtStart,
      nextAnnualFee,
      nextAnnualFeeJMonth,
    );
    if (paymentCount <= 0) return 0;
    if (nextInstallmentAmount <= nextPrincipal / paymentCount) return 0;

    let low = 0;
    let high = 1;

    for (let i = 0; i < 80; i++) {
      const mid = (low + high) / 2;
      const growth = Math.pow(1 + mid, paymentCount);
      const payment = (nextPrincipal * mid * growth) / (growth - 1);
      if (payment < nextInstallmentAmount) low = mid;
      else high = mid;
    }

    return Math.round(high * 12 * 100);
  };

  const updateInstallmentAmount = (
    nextPrincipal: number,
    nextCount: number,
    nextInterestRate: number,
    nextStartJMonth = startJMonth,
    nextFirstInstallmentAtStart = firstInstallmentAtStart,
    nextAnnualFee = annualFee,
    nextAnnualFeeJMonth = annualFeeJMonth,
  ) => {
    setInstallmentAmount(
      calculateInstallmentAmount(
        nextPrincipal,
        nextCount,
        nextInterestRate,
        nextStartJMonth,
        nextFirstInstallmentAtStart,
        nextAnnualFee,
        nextAnnualFeeJMonth,
      ),
    );
  };

  const updateInterestRate = (
    nextPrincipal: number,
    nextCount: number,
    nextInstallmentAmount: number,
    nextStartJMonth = startJMonth,
    nextFirstInstallmentAtStart = firstInstallmentAtStart,
    nextAnnualFee = annualFee,
    nextAnnualFeeJMonth = annualFeeJMonth,
  ) => {
    setInterestRate(
      calculateInterestRate(
        nextPrincipal,
        nextCount,
        nextInstallmentAmount,
        nextStartJMonth,
        nextFirstInstallmentAtStart,
        nextAnnualFee,
        nextAnnualFeeJMonth,
      ),
    );
  };

  const updateLoanCalculation = (
    nextPrincipal: number,
    nextCount: number,
    nextInterestRate: number,
    nextInstallmentAmount: number,
    nextStartJMonth = startJMonth,
    nextFirstInstallmentAtStart = firstInstallmentAtStart,
    nextAnnualFee = annualFee,
    nextAnnualFeeJMonth = annualFeeJMonth,
  ) => {
    if (calculationMode === "payment") {
      updateInstallmentAmount(
        nextPrincipal,
        nextCount,
        nextInterestRate,
        nextStartJMonth,
        nextFirstInstallmentAtStart,
        nextAnnualFee,
        nextAnnualFeeJMonth,
      );
      return;
    }

    updateInterestRate(
      nextPrincipal,
      nextCount,
      nextInstallmentAmount,
      nextStartJMonth,
      nextFirstInstallmentAtStart,
      nextAnnualFee,
      nextAnnualFeeJMonth,
    );
  };

  const applyPreset = (preset: LoanPreset) => {
    const nextCount = preset.values.installmentCount ?? installmentCount;
    const nextInterestRate = preset.values.interestRate ?? interestRate;
    const nextDueDay = preset.values.dueDay ?? 31;
    const nextFirstInstallmentAtStart =
      preset.values.firstInstallmentAtStart ?? firstInstallmentAtStart;
    const nextAnnualFee = preset.values.annualFee ?? annualFee;
    const nextAnnualFeeJMonth =
      preset.values.annualFeeJMonth === "start"
        ? startJMonth
        : (preset.values.annualFeeJMonth ?? annualFeeJMonth);

    if (preset.title && !title.trim()) setTitle(preset.title);
    setCalculationMode("payment");
    setInstallmentCount(nextCount);
    setInterestRate(nextInterestRate);
    setFirstInstallmentAtStart(nextFirstInstallmentAtStart);
    setAnnualFee(nextAnnualFee);
    setAnnualFeeJMonth(nextAnnualFeeJMonth);
    setDueDay(nextDueDay);

    setInstallmentAmount(
      calculateInstallmentAmount(
        principal,
        nextCount,
        nextInterestRate,
        startJMonth,
        nextFirstInstallmentAtStart,
        nextAnnualFee,
        nextAnnualFeeJMonth,
      ),
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus />
        طرح قسطی جدید
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>طرح قسطی جدید</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          action={(fd) =>
            startTransition(async () => {
              const res = await createPlan(fd);
              if (res?.error) toast.error(res.error);
              else {
                toast.success("طرح ساخته شد و جدول اقساط تولید شد");
                setOpen(false);
              }
            })
          }
        >
          <input type="hidden" name="calculationMode" value={calculationMode} />
          <input
            type="hidden"
            name="firstInstallmentAtStart"
            value={firstInstallmentAtStart ? "1" : "0"}
          />
          <section className="grid gap-3">
            <h3 className="text-sm font-bold">اطلاعات طرح</h3>
            <div className="grid gap-2">
              <Label htmlFor="plan-title">عنوان</Label>
              <Input
                id="plan-title"
                name="title"
                placeholder="مثلاً وام خرید خودرو"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>
          </section>

          <section className="grid gap-2 border-t pt-4">
            <h3 className="text-sm font-bold">الگوها</h3>
            <div className="grid grid-cols-4 gap-1.5">
              {LOAN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="min-w-0 rounded-lg border bg-card px-2 py-2 text-center text-xs font-bold transition-colors hover:border-primary/50 hover:bg-primary/5"
                >
                  <span className="block truncate">{preset.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="grid gap-3 border-t pt-4">
            <h3 className="text-sm font-bold">مبلغ و اقساط</h3>
            <Tabs
              value={calculationMode}
              onValueChange={(value) => {
                const nextMode = value as CalculationMode;
                setCalculationMode(nextMode);
                if (nextMode === "rate") {
                  updateInterestRate(
                    principal,
                    installmentCount,
                    installmentAmount,
                  );
                }
              }}
            >
              <TabsList className="w-full">
                <TabsTrigger value="payment">محاسبه قسط</TabsTrigger>
                <TabsTrigger value="rate">محاسبه نرخ سود</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>اصل مبلغ وام</Label>
                <MoneyInput
                  name="principal"
                  value={principal}
                  onValueChange={(value) => {
                    setPrincipal(value);
                    updateLoanCalculation(
                      value,
                      installmentCount,
                      interestRate,
                      installmentAmount,
                    );
                  }}
                />
              </div>
              <div className="grid gap-2">
                <Label>مدت وام (ماه)</Label>
                <NumberInput
                  name="installmentCount"
                  max={480}
                  required
                  value={installmentCount}
                  onValueChange={(value) => {
                    setInstallmentCount(value);
                    updateLoanCalculation(
                      principal,
                      value,
                      interestRate,
                      installmentAmount,
                    );
                  }}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>نرخ سود سالانه ٪</Label>
                <NumberInput
                  name="interestRate"
                  max={100}
                  value={interestRate}
                  onValueChange={(value) => {
                    setInterestRate(value);
                    if (calculationMode === "payment") {
                      updateInstallmentAmount(principal, installmentCount, value);
                    }
                  }}
                />
              </div>
              <div className="grid gap-2">
                <Label>مبلغ هر قسط</Label>
                <MoneyInput
                  name="installmentAmount"
                  value={installmentAmount}
                  onValueChange={(value) => {
                    setInstallmentAmount(value);
                    if (calculationMode === "rate") {
                      updateInterestRate(principal, installmentCount, value);
                    }
                  }}
                />
              </div>
            </div>
          </section>

          <section className="grid gap-3 border-t pt-4">
            <h3 className="text-sm font-bold">زمان‌بندی</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>ماه دریافت وام</Label>
                <select
                  name="startJMonth"
                  className={selectCls}
                  value={startJMonth}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setStartJMonth(value);
                    if (calculationMode === "payment") {
                      setInstallmentAmount(
                        calculateInstallmentAmount(
                          principal,
                          installmentCount,
                          interestRate,
                          value,
                          firstInstallmentAtStart,
                        ),
                      );
                    } else {
                      setInterestRate(
                        calculateInterestRate(
                          principal,
                          installmentCount,
                          installmentAmount,
                          value,
                          firstInstallmentAtStart,
                        ),
                      );
                    }
                  }}
                >
                  {J_MONTHS.map((month, i) => (
                    <option key={month} value={i + 1}>
                      {month}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label>سال دریافت وام</Label>
                <select
                  name="startJYear"
                  className={selectCls}
                  value={startJYear}
                  onChange={(event) => setStartJYear(Number(event.target.value))}
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {toFaDigits(year)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>روز سررسید در ماه</Label>
              <select
                name="dueDay"
                className={selectCls}
                value={dueDay}
                onChange={(event) => setDueDay(Number(event.target.value))}
              >
                {Array.from({ length: 30 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {toFaDigits(i + 1)}
                  </option>
                ))}
                <option value={31}>آخر ماه</option>
              </select>
              <label className="flex items-center justify-between gap-3 rounded-lg border bg-muted/25 px-3 py-2">
                <span className="grid gap-0.5">
                  <span className="text-sm font-bold">قسط اول ابتدای دوره</span>
                  <span className="text-xs text-muted-foreground">
                    برای خریدهای چندبخشی؛ قسط اول در ماه دریافت ثبت می‌شود.
                  </span>
                </span>
                <Switch
                  checked={firstInstallmentAtStart}
                  onCheckedChange={(checked) => {
                    setFirstInstallmentAtStart(checked);
                    updateLoanCalculation(
                      principal,
                      installmentCount,
                      interestRate,
                      installmentAmount,
                      startJMonth,
                      checked,
                    );
                  }}
                />
              </label>
              <p className="text-xs text-muted-foreground">
                کارمزد سالانه در ماه خودش جای قسط را می‌گیرد؛ در آن ماه قسط جدا ثبت نمی‌شود.
              </p>
            </div>
          </section>

          <section className="grid gap-3 border-t pt-4">
            <h3 className="text-sm font-bold">کارمزدها</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>درصد کارمزد سالانه</Label>
                <NumberInput
                  name="annualFee"
                  max={100}
                  placeholder="۴"
                  value={annualFee}
                  onValueChange={(value) => {
                    setAnnualFee(value);
                    if (calculationMode === "payment") {
                      setInstallmentAmount(
                        calculateInstallmentAmount(
                          principal,
                          installmentCount,
                          interestRate,
                          startJMonth,
                          firstInstallmentAtStart,
                          value,
                        ),
                      );
                    } else {
                      setInterestRate(
                        calculateInterestRate(
                          principal,
                          installmentCount,
                          installmentAmount,
                          startJMonth,
                          firstInstallmentAtStart,
                          value,
                        ),
                      );
                    }
                  }}
                />
              </div>
              <div className="grid gap-2">
                <Label>ماه کارمزد سالانه</Label>
                <select
                  name="annualFeeJMonth"
                  className={selectCls}
                  value={annualFeeJMonth}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setAnnualFeeJMonth(value);
                    if (calculationMode === "payment") {
                      setInstallmentAmount(
                        calculateInstallmentAmount(
                          principal,
                          installmentCount,
                          interestRate,
                          startJMonth,
                          firstInstallmentAtStart,
                          annualFee,
                          value,
                        ),
                      );
                    } else {
                      setInterestRate(
                        calculateInterestRate(
                          principal,
                          installmentCount,
                          installmentAmount,
                          startJMonth,
                          firstInstallmentAtStart,
                          annualFee,
                          value,
                        ),
                      );
                    }
                  }}
                >
                  {J_MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>جریمه دیرکرد هر قسط</Label>
                <MoneyInput name="lateFee" />
              </div>
            </div>
          </section>

          <section className="grid gap-3 border-t pt-4">
            <h3 className="text-sm font-bold">یادداشت</h3>
            <Textarea name="notes" rows={2} />
          </section>

          <Button type="submit" disabled={pending}>
            {pending ? "در حال ذخیره…" : "ساخت طرح و جدول اقساط"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
