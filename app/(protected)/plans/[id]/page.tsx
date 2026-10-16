import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Banknote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PaymentActions } from "@/components/payment-actions";
import { DeletePlanButton } from "@/components/delete-plan-button";
import { EditPlanButton } from "@/components/edit-plan-button";
import { PaymentStatusBadge } from "@/components/status-badge";
import { getPlan, paymentDerivedStatus } from "@/lib/data";
import { formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate, formatJMonth, todayISO } from "@/lib/jalali";

export const dynamic = "force-dynamic";

export default async function PlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const plan = await getPlan(Number(id));
  if (!plan) notFound();

  const today = todayISO();
  const totalAmount = plan.payments.reduce((s, p) => s + p.amount, 0);
  const paidAmount = plan.payments.reduce((s, p) => s + p.paidAmount, 0);
  const pct = totalAmount ? Math.round((paidAmount / totalAmount) * 100) : 0;

  return (
    <div className="stagger space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/plans"
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
          >
            <ArrowRight className="size-3.5" />
            همه طرح‌ها
          </Link>
          <h1 className="font-display mt-3 text-5xl font-bold leading-tight">{plan.title}</h1>
          <p className="mt-1 text-sm leading-7 text-muted-foreground">
            دریافت وام در {formatJMonth(plan.startJYear, plan.startJMonth)} ·{" "}
            دوره {toFaDigits(plan.installmentCount)} ماهه · سررسید{" "}
            {plan.dueDay === 31 ? "آخر هر ماه" : `${toFaDigits(plan.dueDay)} هر ماه`}
            {plan.firstInstallmentAtStart && " · قسط اول ابتدای دوره"}
          </p>
          {plan.notes && (
            <p className="text-sm text-muted-foreground mt-2">{plan.notes}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <EditPlanButton
            plan={{
              id: plan.id,
              title: plan.title,
              principal: plan.principal,
              interestRate: plan.interestRate,
              installmentCount: plan.installmentCount,
              installmentAmount: plan.installmentAmount,
              startJYear: plan.startJYear,
              startJMonth: plan.startJMonth,
              dueDay: plan.dueDay,
              firstInstallmentAtStart: plan.firstInstallmentAtStart,
              annualFee: plan.annualFee,
              annualFeeJMonth: plan.annualFeeJMonth,
              lateFee: plan.lateFee,
              notes: plan.notes,
            }}
          />
          <DeletePlanButton planId={plan.id} title={plan.title} />
        </div>
      </header>

      <section className="surface-hero rounded-3xl p-5 md:p-6">
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <div className="text-xs text-muted-foreground">کل مبلغ</div>
            <div className="mt-1.5 text-xl font-black tabular-fa">
              {formatMoney(totalAmount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">پرداخت‌شده</div>
            <div className="mt-1.5 text-xl font-black text-emerald-300 tabular-fa">
              {formatMoney(paidAmount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">مانده</div>
            <div className="mt-1.5 text-xl font-black text-primary tabular-fa">
              {formatMoney(totalAmount - paidAmount)}
            </div>
          </div>
        </div>
        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>پیشرفت پرداخت</span>
            <span className="font-bold text-foreground/85 tabular-fa">٪{toFaDigits(pct)}</span>
          </div>
          <Progress value={pct} />
        </div>
      </section>

      <Card className="py-2">
        <CardContent className="overflow-x-auto px-2 md:px-3">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right text-xs text-muted-foreground">قسط</TableHead>
                <TableHead className="text-right text-xs text-muted-foreground">سررسید</TableHead>
                <TableHead className="text-right text-xs text-muted-foreground">مبلغ</TableHead>
                <TableHead className="text-right text-xs text-muted-foreground">پرداختی</TableHead>
                <TableHead className="text-right text-xs text-muted-foreground">وضعیت</TableHead>
                <TableHead className="text-right text-xs text-muted-foreground">چک</TableHead>
                <TableHead className="text-left text-xs text-muted-foreground">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan.payments.map((p) => {
                const status = paymentDerivedStatus(p, today);
                return (
                  <TableRow
                    key={p.id}
                    className={
                      status === "overdue"
                        ? "bg-red-500/[0.06] hover:bg-red-500/10"
                        : "hover:bg-white/[0.03]"
                    }
                  >
                    <TableCell className="font-medium">
                      {p.isAnnualFee ? (
                        <Badge
                          variant="outline"
                          className="border-orange-400/25 bg-orange-400/10 text-orange-200"
                        >
                          کارمزد سالانه
                        </Badge>
                      ) : (
                        <>قسط {toFaDigits(p.seq)}</>
                      )}
                      {p.notes && (
                        <span className="block text-xs text-muted-foreground mt-0.5">
                          {p.notes}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-foreground/80">{formatJDate(p.dueDate)}</TableCell>
                    <TableCell className="font-medium tabular-fa">{formatMoney(p.amount)}</TableCell>
                    <TableCell className="tabular-fa">
                      {p.paidAmount > 0 ? formatMoney(p.paidAmount) : "—"}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={status} />
                    </TableCell>
                    <TableCell>
                      {p.chequeLinks.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-sky-300">
                          <Banknote className="size-3.5" />
                          {p.chequeLinks
                            .map((l) => l.cheque.chequeNumber)
                            .join("، ")}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <PaymentActions
                        payment={{
                          id: p.id,
                          amount: p.amount,
                          paidAmount: p.paidAmount,
                          status: p.status,
                          dueDate: p.dueDate,
                          notes: p.notes,
                          hasLateFee: plan.lateFee > 0,
                        }}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
