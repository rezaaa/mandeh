"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  CircleDollarSign,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  AlarmClockPlus,
} from "lucide-react";
import {
  recordPayment,
  undoPayment,
  adjustPayment,
  applyLateFee,
} from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput } from "@/components/money-input";
import { JalaliDateFields } from "@/components/jalali-date-fields";
import { isoToJalali } from "@/lib/jalali";

type PaymentRow = {
  id: number;
  amount: number;
  paidAmount: number;
  status: string;
  dueDate: string;
  notes: string | null;
  hasLateFee: boolean;
};

export function PaymentActions({ payment }: { payment: PaymentRow }) {
  const [pending, startTransition] = useTransition();
  const [partialOpen, setPartialOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const run = (fn: () => Promise<{ error?: string } | undefined>, ok: string) =>
    startTransition(async () => {
      const res = await fn();
      if (res?.error) toast.error(res.error);
      else toast.success(ok);
    });

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {payment.status !== "paid" && (
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => run(() => recordPayment(payment.id), "پرداخت ثبت شد")}
        >
          <CheckCircle2 className="text-emerald-600" />
          پرداخت کامل
        </Button>
      )}

      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => setEditOpen(true)}
      >
        <Pencil />
        ویرایش
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="icon-sm" variant="ghost" />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {payment.status !== "paid" && (
            <DropdownMenuItem onClick={() => setPartialOpen(true)}>
              <CircleDollarSign />
              پرداخت جزئی
            </DropdownMenuItem>
          )}
          {payment.hasLateFee && (
            <DropdownMenuItem
              onClick={() =>
                run(() => applyLateFee(payment.id), "جریمه دیرکرد اضافه شد")
              }
            >
              <AlarmClockPlus />
              افزودن جریمه دیرکرد
            </DropdownMenuItem>
          )}
          {payment.paidAmount > 0 && (
            <DropdownMenuItem
              onClick={() =>
                run(() => undoPayment(payment.id), "پرداخت برگشت خورد")
              }
            >
              <RotateCcw />
              برگرداندن پرداخت
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* partial payment */}
      <Dialog open={partialOpen} onOpenChange={setPartialOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>پرداخت جزئی</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            action={(fd) =>
              startTransition(async () => {
                const res = await recordPayment(
                  payment.id,
                  String(fd.get("amount") ?? ""),
                );
                if (res?.error) toast.error(res.error);
                else {
                  toast.success("پرداخت جزئی ثبت شد");
                  setPartialOpen(false);
                }
              })
            }
          >
            <div className="grid gap-2">
              <Label>مبلغ پرداختی</Label>
              <MoneyInput name="amount" required />
            </div>
            <Button type="submit" disabled={pending}>
              ثبت
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* manual adjustment */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ویرایش قسط</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            action={(fd) =>
              startTransition(async () => {
                const res = await adjustPayment(payment.id, {
                  amount: String(fd.get("amount") ?? ""),
                  dueDate: String(fd.get("dueDate") ?? ""),
                  notes: String(fd.get("notes") ?? ""),
                });
                if (res?.error) toast.error(res.error);
                else {
                  toast.success("قسط به‌روزرسانی شد");
                  setEditOpen(false);
                }
              })
            }
          >
            <div className="grid gap-2">
              <Label>مبلغ قسط</Label>
              <MoneyInput name="amount" defaultValue={payment.amount} required />
            </div>
            <div className="grid gap-2">
              <Label>تاریخ سررسید</Label>
              <JalaliDateFields
                name="dueDate"
                defaultValue={isoToJalali(payment.dueDate)}
              />
            </div>
            <div className="grid gap-2">
              <Label>یادداشت</Label>
              <Textarea
                name="notes"
                rows={2}
                defaultValue={payment.notes ?? ""}
              />
            </div>
            <Button type="submit" disabled={pending}>
              ذخیره تغییرات
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
