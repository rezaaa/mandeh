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
    <div className="space-y-6 pb-20 md:pb-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">چک‌ها</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {toFaDigits(cheques.length)} برگ چک · در جریان:{" "}
            <span className="font-bold text-foreground tabular-fa">
              {formatMoney(openTotal)}
            </span>
          </p>
        </div>
        <ChequeForm linkablePayments={linkable} />
      </header>

      {cheques.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center space-y-3">
            <Banknote className="size-10 mx-auto text-muted-foreground/50" />
            <p className="font-bold">هنوز چکی ثبت نکرده‌اید</p>
            <p className="text-sm text-muted-foreground">
              چک می‌تواند مستقل باشد یا به یک یا چند قسط متصل شود.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-2 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">چک</TableHead>
                  <TableHead className="text-right">در وجه</TableHead>
                  <TableHead className="text-right">مبلغ</TableHead>
                  <TableHead className="text-right">سررسید</TableHead>
                  <TableHead className="text-right">وضعیت</TableHead>
                  <TableHead className="text-right">اتصال</TableHead>
                  <TableHead className="text-left">عملیات</TableHead>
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
                          ? "bg-red-50/60"
                          : undefined
                      }
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 place-items-center rounded-md border bg-muted/50 shrink-0">
                            <Banknote className="size-4 text-muted-foreground" />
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
                            className="ms-2 bg-red-100 text-red-800 border-red-200"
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
