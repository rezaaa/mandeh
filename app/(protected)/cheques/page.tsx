import Link from "next/link";
import { Banknote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChequeForm, type LinkablePayment } from "@/components/cheque-form";
import { ChequeActions, ChequeStatusSelect } from "@/components/cheque-actions";
import { getCheques, getOpenPayments, chequeIsOverdue } from "@/lib/data";
import { formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate, todayISO } from "@/lib/jalali";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function ChequesPage() {
  const [cheques, openPayments] = await Promise.all([
    getCheques(),
    getOpenPayments(),
  ]);
  const today = todayISO();

  const linkable: LinkablePayment[] = openPayments.map((p) => ({
    id: p.id,
    seq: p.seq,
    dueDate: p.dueDate,
    amount: p.amount,
    paidAmount: p.paidAmount,
    isAnnualFee: p.isAnnualFee,
    planTitle: p.plan.title,
    planCount: p.plan.installmentCount,
  }));

  const openTotal = cheques
    .filter((c) => c.status === "pending" || c.status === "deposited")
    .reduce((s, c) => s + c.amount, 0);

  return (
    <div className="stagger space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-bold leading-tight">چک‌ها</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {toFaDigits(cheques.length)} برگ چک · در جریان:{" "}
            <span className="font-bold text-primary tabular-fa">
              {formatMoney(openTotal)}
            </span>
          </p>
        </div>
        <ChequeForm linkablePayments={linkable} />
      </header>

      {cheques.length === 0 ? (
        <Card className="border border-dashed border-white/15 bg-transparent ring-0">
          <CardContent className="space-y-3 py-16 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/20">
              <Banknote className="size-6" />
            </span>
            <p className="font-display text-2xl font-bold">هنوز چکی ثبت نکرده‌اید</p>
            <p className="text-sm text-muted-foreground">
              چک می‌تواند مستقل باشد یا به یک یا چند قسط متصل شود.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-2">
          <CardContent className="overflow-x-auto px-2 md:px-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right text-xs text-muted-foreground">چک</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">در وجه</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">مبلغ</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">سررسید</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">وضعیت</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">اتصال</TableHead>
                  <TableHead className="text-left text-xs text-muted-foreground">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cheques.map((c) => {
                  const overdue = chequeIsOverdue(c, today);
                  return (
                    <TableRow
                      key={c.id}
                      className={
                        c.status === "bounced" || overdue
                          ? "bg-red-500/[0.06] hover:bg-red-500/10"
                          : "hover:bg-white/[0.03]"
                      }
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/20">
                            <Banknote className="size-4" />
                          </span>
                          <span>
                            <span className="block font-medium">
                              {toFaDigits(c.chequeNumber)}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              بانک {c.bankName}
                            </span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>{c.payee}</TableCell>
                      <TableCell className="tabular-fa font-medium">
                        {formatMoney(c.amount)}
                      </TableCell>
                      <TableCell>
                        {formatJDate(c.dueDate)}
                        {overdue && (
                          <Badge
                            variant="outline"
                            className="ms-2 border-red-400/30 bg-red-400/12 text-red-300"
                          >
                            معوق
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <ChequeStatusSelect chequeId={c.id} status={c.status} />
                      </TableCell>
                      <TableCell>
                        {c.chequeLinks.length === 0 ? (
                          <span className="text-xs text-muted-foreground">مستقل</span>
                        ) : (
                          <div className="space-y-0.5">
                            {c.chequeLinks.map((l) => (
                              <Link
                                key={l.id}
                                href={`/plans/${l.payment.planId}`}
                                className="block text-xs text-primary hover:underline"
                              >
                                {l.payment.isAnnualFee
                                  ? `کارمزد «${toFaDigits(l.payment.plan.title)}»`
                                  : `قسط ${toFaDigits(l.payment.seq)} «${toFaDigits(l.payment.plan.title)}»`}
                              </Link>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-left">
                        <ChequeActions
                          chequeId={c.id}
                          chequeNumber={c.chequeNumber}
                          linkedPaymentIds={c.chequeLinks.map((l) => l.paymentId)}
                          linkablePayments={linkable}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
