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
    <div className="space-y-6 pb-20 md:pb-0">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/plans"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-4" />
            همه طرح‌ها
          </Link>
          <h1 className="text-3xl font-black tracking-tight mt-2">{plan.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">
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

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">کل مبلغ</div>
            <div className="text-lg font-black tabular-fa mt-1">
              {formatMoney(totalAmount)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground">پرداخت‌شده</div>
            <div className="text-lg font-black tabular-fa mt-1 text-emerald-700">
              {formatMoney(paidAmount)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>پیشرفت</span>
              <span className="tabular-fa">٪{toFaDigits(pct)}</span>
            </div>
            <Progress value={pct} className="mt-3" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-2 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">قسط</TableHead>
                <TableHead className="text-right">سررسید</TableHead>
                <TableHead className="text-right">مبلغ</TableHead>
                <TableHead className="text-right">پرداختی</TableHead>
                <TableHead className="text-right">وضعیت</TableHead>
                <TableHead className="text-right">چک</TableHead>
                <TableHead className="text-left">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plan.payments.map((p) => {
                const status = paymentDerivedStatus(p, today);
                return (
                  <TableRow
                    key={p.id}
                    className={status === "overdue" ? "bg-red-50/60" : undefined}
                  >
                    <TableCell className="font-medium">
                      {p.isAnnualFee ? (
                        <Badge
                          variant="outline"
                          className="bg-amber-50 text-amber-800 border-amber-200"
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
                    <TableCell>{formatJDate(p.dueDate)}</TableCell>
                    <TableCell className="tabular-fa">{formatMoney(p.amount)}</TableCell>
                    <TableCell className="tabular-fa">
                      {p.paidAmount > 0 ? formatMoney(p.paidAmount) : "—"}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={status} />
                    </TableCell>
                    <TableCell>
                      {p.chequeLinks.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-sky-700">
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
