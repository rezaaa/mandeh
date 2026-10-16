import Link from "next/link";
import { ChevronLeft, Coins } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlanForm } from "@/components/plan-form";
import { getPlans, paymentDerivedStatus } from "@/lib/data";
import { formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate, todayISO } from "@/lib/jalali";

export const dynamic = "force-dynamic";

/** Gold progress ring drawn with a conic gradient. */
function ProgressRing({ pct }: { pct: number }) {
  return (
    <div
      className="relative grid size-20 shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(var(--primary) ${pct * 3.6}deg, oklch(1 0 0 / 0.07) 0)`,
      }}
      role="img"
      aria-label={`٪${toFaDigits(pct)} پرداخت شده`}
    >
      <div className="grid size-[4.1rem] place-items-center rounded-full bg-card shadow-[inset_0_1px_0_oklch(1_0_0/0.05)]">
        <span className="text-lg font-black leading-none text-primary tabular-fa">
          ٪{toFaDigits(pct)}
        </span>
      </div>
    </div>
  );
}

export default async function PlansPage() {
  const plans = await getPlans();
  const today = todayISO();

  return (
    <div className="stagger space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {toFaDigits(plans.length)} طرح فعال
          </p>
          <h1 className="font-display mt-1 text-5xl font-bold leading-tight">طرح‌های قسطی</h1>
        </div>
        <PlanForm />
      </header>

      {plans.length === 0 ? (
        <Card className="border border-dashed border-white/15 bg-transparent ring-0">
          <CardContent className="space-y-3 py-16 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Coins className="size-6" />
            </span>
            <p className="font-display text-2xl font-bold">هنوز طرح قسطی ثبت نکرده‌اید</p>
            <p className="text-sm text-muted-foreground">
              با «طرح قسطی جدید» اولین طرح را بسازید؛ جدول اقساط ماهانه خودکار
              تولید می‌شود.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {plans.map((plan) => {
            const installments = plan.payments.filter((p) => !p.isAnnualFee);
            const paidCount = installments.filter((p) => p.status === "paid").length;
            const totalAmount = plan.payments.reduce((s, p) => s + p.amount, 0);
            const paidAmount = plan.payments.reduce((s, p) => s + p.paidAmount, 0);
            const overdue = plan.payments.filter(
              (p) => paymentDerivedStatus(p, today) === "overdue",
            );
            const nextDue = plan.payments.find(
              (p) => p.status !== "paid" && p.dueDate >= today,
            );
            const pct = totalAmount ? Math.round((paidAmount / totalAmount) * 100) : 0;

            return (
              <Link
                key={plan.id}
                href={`/plans/${plan.id}`}
                className="group rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                <Card className="h-full transition-all duration-300 group-hover:-translate-y-1 group-hover:ring-primary/30 group-hover:shadow-[inset_0_1px_0_0_oklch(1_0_0/0.05),0_30px_60px_-30px_oklch(0.82_0.125_78/0.25)]">
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div className="min-w-0 space-y-3">
                      <CardTitle className="text-2xl font-bold leading-snug">{plan.title}</CardTitle>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="outline" className="border-white/10 bg-white/[0.04] text-foreground/75">
                          {toFaDigits(paidCount)} از {toFaDigits(plan.installmentCount)} قسط
                        </Badge>
                        {plan.annualFee > 0 && (
                          <Badge variant="outline" className="border-orange-400/25 bg-orange-400/10 text-orange-200">
                            کارمزد سالانه
                          </Badge>
                        )}
                        {plan.firstInstallmentAtStart && (
                          <Badge variant="outline" className="border-white/10 text-foreground/65">
                            قسط اول ابتدای دوره
                          </Badge>
                        )}
                        {overdue.length > 0 && (
                          <Badge variant="outline" className="border-red-400/30 bg-red-400/12 text-red-300">
                            {toFaDigits(overdue.length)} قسط معوق
                          </Badge>
                        )}
                      </div>
                    </div>
                    <ProgressRing pct={pct} />
                  </CardHeader>
                  <CardContent className="mt-auto">
                    <div className="grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl border border-white/[0.07] bg-black/15 py-3 text-sm">
                      <div className="px-3">
                        <div className="text-xs text-muted-foreground">مبلغ هر قسط</div>
                        <div className="mt-1 font-bold tabular-fa">
                          {formatMoney(plan.installmentAmount)}
                        </div>
                      </div>
                      <div className="px-3">
                        <div className="text-xs text-muted-foreground">مانده</div>
                        <div className="mt-1 font-bold text-primary tabular-fa">
                          {formatMoney(totalAmount - paidAmount)}
                        </div>
                      </div>
                      <div className="px-3">
                        <div className="text-xs text-muted-foreground">قسط بعدی</div>
                        <div className="mt-1 font-bold">
                          {nextDue ? formatJDate(nextDue.dueDate) : "—"}
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-end gap-1 text-xs text-muted-foreground transition-colors group-hover:text-primary">
                      جدول اقساط
                      <ChevronLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
