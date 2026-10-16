"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { updatePlanTerms } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { MoneyInput } from "@/components/money-input";
import { NumberInput } from "@/components/number-input";
import { selectCls } from "@/components/jalali-date-fields";
import { J_MONTHS, todayJalali, toFaDigits } from "@/lib/jalali";
import { resolveLoanPreset, type LoanPreset } from "@/lib/loan-presets";
import { LoanPresetPicker } from "@/components/loan-preset-picker";

import {
  calculateInstallmentAmount,
  calculateInterestRate,
  type CalculationMode,
} from "@/lib/loan-calculations";

type EditablePlan = {
  id: number;
  title: string;
  principal: number;
  interestRate: number;
  installmentCount: number;
  installmentAmount: number;
  startJYear: number;
  startJMonth: number;
  dueDay: number;
  firstInstallmentAtStart: boolean;
  annualFee: number;
  annualFeeJMonth: number | null;
  lateFee: number;
  notes: string | null;
};

export function EditPlanButton({ plan }: { plan: EditablePlan }) {
  const [open, setOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [calculationMode, setCalculationMode] =
    useState<CalculationMode>("payment");
  const [title, setTitle] = useState(plan.title);
  const [principal, setPrincipal] = useState(plan.principal);
  const [installmentCount, setInstallmentCount] = useState(plan.installmentCount);
  const [installmentAmount, setInstallmentAmount] = useState(plan.installmentAmount);
  const [interestRate, setInterestRate] = useState(plan.interestRate);
  const [startJYear, setStartJYear] = useState(plan.startJYear);
  const [startJMonth, setStartJMonth] = useState(plan.startJMonth);
  const [dueDay, setDueDay] = useState(plan.dueDay);
  const [firstInstallmentAtStart, setFirstInstallmentAtStart] = useState(
    plan.firstInstallmentAtStart,
  );
  const [annualFee, setAnnualFee] = useState(plan.annualFee);
  const [annualFeeJMonth, setAnnualFeeJMonth] = useState(plan.annualFeeJMonth ?? 1);
  const [lateFee, setLateFee] = useState(plan.lateFee);
  const [notes, setNotes] = useState(plan.notes ?? "");
  const today = todayJalali();
  const years = Array.from({ length: 31 }, (_, i) => today.jy - 5 + i);

  const resetForm = () => {
    setSelectedPresetId(null);
    setCalculationMode("payment");
    setTitle(plan.title);
    setPrincipal(plan.principal);
    setInstallmentCount(plan.installmentCount);
    setInstallmentAmount(plan.installmentAmount);
    setInterestRate(plan.interestRate);
    setStartJYear(plan.startJYear);
    setStartJMonth(plan.startJMonth);
    setDueDay(plan.dueDay);
    setFirstInstallmentAtStart(plan.firstInstallmentAtStart);
    setAnnualFee(plan.annualFee);
    setAnnualFeeJMonth(plan.annualFeeJMonth ?? 1);
    setLateFee(plan.lateFee);
    setNotes(plan.notes ?? "");
  };

  const updateLoanCalculation = (
    nextPrincipal: number,
    nextCount: number,
    nextInterestRate: number,
    nextInstallmentAmount: number,
  ) => {
    const paymentCount = nextCount;

    if (calculationMode === "payment") {
      setInstallmentAmount(
        calculateInstallmentAmount(nextPrincipal, paymentCount, nextInterestRate),
      );
      return;
    }

    setInterestRate(
      calculateInterestRate(nextPrincipal, paymentCount, nextInstallmentAmount),
    );
  };

  const presetFields = {
    title, installmentCount, interestRate, dueDay, firstInstallmentAtStart,
    annualFee, annualFeeJMonth, startJMonth,
  };

  const applyPreset = (preset: LoanPreset) => {
    const next = resolveLoanPreset(preset, presetFields);
    setSelectedPresetId(preset.id);
    setTitle(next.title);
    setCalculationMode("payment");
    setInstallmentCount(next.installmentCount);
    setInterestRate(next.interestRate);
    setDueDay(next.dueDay);
    setFirstInstallmentAtStart(next.firstInstallmentAtStart);
    setAnnualFee(next.annualFee);
    setAnnualFeeJMonth(next.annualFeeJMonth);
    setInstallmentAmount(
      calculateInstallmentAmount(principal, next.installmentCount, next.interestRate),
    );
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => {
          resetForm();
          setOpen(true);
        }}
      >
        <Pencil />
        ویرایش وام
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>ویرایش وام</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            action={(fd) =>
              startTransition(async () => {
                const res = await updatePlanTerms(plan.id, fd);
                if (res?.error) toast.error(res.error);
                else {
                  toast.success("وام به‌روزرسانی شد");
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
                <Label htmlFor="plan-title-edit">عنوان</Label>
                <Input
                  id="plan-title-edit"
                  name="title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                />
              </div>
            </section>

            <LoanPresetPicker
              selectedId={selectedPresetId}
              fields={presetFields}
              principal={principal}
              onSelect={applyPreset}
            />

            <section className="grid gap-3 border-t pt-4">
              <h3 className="text-sm font-bold">مبلغ و اقساط</h3>
              <Tabs
                value={calculationMode}
                onValueChange={(value) => {
                  const nextMode = value as CalculationMode;
                  setCalculationMode(nextMode);
                  if (nextMode === "rate") {
                    const paymentCount = installmentCount;
                    setInterestRate(
                      calculateInterestRate(
                        principal,
                        paymentCount,
                        installmentAmount,
                      ),
                    );
                  } else {
                    setInstallmentAmount(
                      calculateInstallmentAmount(principal, installmentCount, interestRate),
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
                        const paymentCount = installmentCount;
                        setInstallmentAmount(
                          calculateInstallmentAmount(
                            principal,
                            paymentCount,
                            value,
                          ),
                        );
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
                        const paymentCount = installmentCount;
                        setInterestRate(
                          calculateInterestRate(
                            principal,
                            paymentCount,
                            value,
                          ),
                        );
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
                      updateLoanCalculation(
                        principal,
                        installmentCount,
                        interestRate,
                        installmentAmount,
                      );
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
                  <Label>سال شروع</Label>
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
                      );
                    }}
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  کارمزد سالانه جدا از قسط همان ماه ثبت می‌شود و تعداد اقساط را کم نمی‌کند.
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
                    value={annualFee}
                    onValueChange={(value) => {
                      setAnnualFee(value);
                      updateLoanCalculation(
                        principal,
                        installmentCount,
                        interestRate,
                        installmentAmount,
                      );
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
                      updateLoanCalculation(
                        principal,
                        installmentCount,
                        interestRate,
                        installmentAmount,
                      );
                    }}
                  >
                    {J_MONTHS.map((month, i) => (
                      <option key={month} value={i + 1}>
                        {month}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label>جریمه دیرکرد هر قسط</Label>
                <MoneyInput
                  name="lateFee"
                  value={lateFee}
                  onValueChange={setLateFee}
                />
              </div>
            </section>

            <section className="grid gap-3 border-t pt-4">
              <h3 className="text-sm font-bold">یادداشت</h3>
              <Textarea
                name="notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </section>

            <p className="text-xs leading-5 text-muted-foreground">
              اقساط پرداخت‌شده یا متصل به چک حفظ می‌شوند؛ فقط ردیف‌های آزاد
              دوباره با شرایط جدید تنظیم می‌شوند.
            </p>

            <Button type="submit" disabled={pending}>
              {pending ? "در حال ذخیره…" : "ذخیره و بازسازی اقساط"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
