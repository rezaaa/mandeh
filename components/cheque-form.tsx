"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { createCheque } from "@/app/actions/cheques";
import { Button } from "@/components/ui/button";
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
import { MoneyInput } from "@/components/money-input";
import { JalaliDateFields, selectCls } from "@/components/jalali-date-fields";
import { IRAN_BANKS, formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate } from "@/lib/jalali";

export type LinkablePayment = {
  id: number;
  seq: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  isAnnualFee: boolean;
  planTitle: string;
  planCount: number;
};

export function ChequeForm({
  linkablePayments,
}: {
  linkablePayments: LinkablePayment[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus />
        چک جدید
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ثبت چک</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          action={(fd) =>
            startTransition(async () => {
              const res = await createCheque(fd);
              if (res?.error) toast.error(res.error);
              else {
                toast.success("چک ثبت شد");
                setOpen(false);
              }
            })
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>شماره چک / صیاد</Label>
              <Input
                name="chequeNumber"
                dir="ltr"
                className="text-left"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label>مبلغ</Label>
              <MoneyInput name="amount" required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label>بانک</Label>
              <select name="bankName" className={selectCls} required>
                {IRAN_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>در وجه / گیرنده</Label>
              <Input name="payee" required />
            </div>
          </div>

          <div className="grid gap-2">
            <Label>تاریخ سررسید</Label>
            <JalaliDateFields name="dueDate" />
          </div>

          {linkablePayments.length > 0 && (
            <div className="grid gap-2">
              <Label>اتصال به اقساط (اختیاری)</Label>
              <div className="max-h-44 overflow-y-auto rounded-lg border divide-y">
                {linkablePayments.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-muted/60"
                  >
                    <input
                      type="checkbox"
                      name="paymentIds"
                      value={p.id}
                      className="size-4 accent-primary"
                    />
                    <span className="flex-1">
                      {p.isAnnualFee
                        ? `کارمزد سالانه «${toFaDigits(p.planTitle)}»`
                        : `قسط ${toFaDigits(p.seq)} از ${toFaDigits(p.planCount)} «${toFaDigits(p.planTitle)}»`}
                      <span className="block text-xs text-muted-foreground">
                        {formatJDate(p.dueDate)} — {formatMoney(p.amount - p.paidAmount)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                یک چک می‌تواند یک یا چند قسط را پوشش دهد، یا مستقل باشد.
              </p>
            </div>
          )}

          <div className="grid gap-2">
            <Label>یادداشت</Label>
            <Textarea name="notes" rows={2} />
          </div>

          <Button type="submit" disabled={pending}>
            {pending ? "در حال ذخیره…" : "ثبت چک"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
