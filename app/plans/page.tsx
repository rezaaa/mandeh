import Link from "next/link";
import { ChevronLeft, Coins } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { PlanForm } from "@/components/plan-form";
import { getPlans, paymentDerivedStatus } from "@/lib/data";
import { formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate, todayISO } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const plans = await getPlans();
  const today = todayISO();

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">طرح‌های قسطی</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {toFaDigits(plans.length)} طرح فعال
          </p>
        </div>
        <PlanForm />
      </header>

      {plans.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-3">
            <Coins className="size-10 mx-auto text-muted-foreground/50" />
            <p className="font-bold">هنوز طرح قسطی ثبت نکرده‌اید</p>
            <p className="text-sm text-muted-foreground">
              با «طرح قسطی جدید» اولین طرح را بسازید؛ جدول اقساط ماهانه خودکار
              تولید می‌شود.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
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
              <Link key={plan.id} href={`/plans/${plan.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardHeader className="flex flex-row items-start justify-between">
                    <CardTitle className="text-lg">{plan.title}</CardTitle>
                    <ChevronLeft className="size-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">
                        {toFaDigits(paidCount)} قسط پرداخت‌شده · دوره {toFaDigits(plan.installmentCount)} ماهه
                      </Badge>
                      {plan.annualFee > 0 && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200">
                          کارمزد سالانه
                        </Badge>
                      )}
                      {plan.firstInstallmentAtStart && (
                        <Badge variant="outline">
                          قسط اول ابتدای دوره
                        </Badge>
                      )}
                      {overdue.length > 0 && (
                        <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200">
                          {toFaDigits(overdue.length)} قسط معوق
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>پیشرفت پرداخت</span>
                        <span className="tabular-fa">٪{toFaDigits(pct)}</span>
                      </div>
                      <Progress value={pct} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <div className="text-xs text-muted-foreground">مبلغ هر قسط</div>
                        <div className="font-bold tabular-fa">
                          {formatMoney(plan.installmentAmount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">قسط بعدی</div>
                        <div className="font-bold">
                          {nextDue ? formatJDate(nextDue.dueDate) : "—"}
                        </div>
                      </div>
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
