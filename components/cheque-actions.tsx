"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Link2, MoreHorizontal, Trash2 } from "lucide-react";
import {
  updateChequeStatus,
  deleteCheque,
  setChequeLinks,
} from "@/app/actions/cheques";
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
import { selectCls } from "@/components/jalali-date-fields";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CHEQUE_STATUS_LABELS, formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate } from "@/lib/jalali";
import type { LinkablePayment } from "@/components/cheque-form";

export function ChequeStatusSelect({
  chequeId,
  status,
}: {
  chequeId: number;
  status: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <select
      className={selectCls + " h-8 w-auto text-xs"}
      value={status}
      disabled={pending}
      onChange={(e) =>
        startTransition(async () => {
          const res = await updateChequeStatus(chequeId, e.target.value);
          if (res?.error) toast.error(res.error);
          else if (e.target.value === "paid")
            toast.success("چک پاس شد و اقساط متصل تسویه شدند");
          else toast.success("وضعیت چک تغییر کرد");
        })
      }
    >
      {Object.entries(CHEQUE_STATUS_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function ChequeActions({
  chequeId,
  chequeNumber,
  linkedPaymentIds,
  linkablePayments,
}: {
  chequeId: number;
  chequeNumber: string;
  linkedPaymentIds: number[];
  linkablePayments: LinkablePayment[];
}) {
  const [pending, startTransition] = useTransition();
  const [linkOpen, setLinkOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setLinkOpen(true)}>
            <Link2 />
            اتصال به اقساط
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 />
            حذف چک
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="حذف چک"
        description={`چک ${toFaDigits(chequeNumber)} برای همیشه حذف می‌شود. اتصال آن به اقساط هم از بین می‌رود.`}
        confirmLabel="حذف چک"
        pending={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await deleteCheque(chequeId);
            if (res?.error) toast.error(res.error);
            else {
              toast.success("چک حذف شد");
              setDeleteOpen(false);
            }
          })
        }
      />

      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>اتصال چک به اقساط</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            action={(fd) =>
              startTransition(async () => {
                const ids = fd.getAll("paymentIds").map(Number);
                const res = await setChequeLinks(chequeId, ids);
                if (res?.error) toast.error(res.error);
                else {
                  toast.success("اتصال‌ها به‌روزرسانی شد");
                  setLinkOpen(false);
                }
              })
            }
          >
            {linkablePayments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                قسط باز و پرداخت‌نشده‌ای وجود ندارد.
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto rounded-lg border divide-y">
                {linkablePayments.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-muted/60"
                  >
                    <input
                      type="checkbox"
                      name="paymentIds"
                      value={p.id}
                      defaultChecked={linkedPaymentIds.includes(p.id)}
                      className="size-4 accent-primary"
                    />
                    <span className="flex-1">
                      {p.isAnnualFee
                        ? `کارمزد سالانه «${toFaDigits(p.planTitle)}»`
                        : `قسط ${toFaDigits(p.seq)} از ${toFaDigits(p.planCount)} «${toFaDigits(p.planTitle)}»`}
                      <span className="block text-xs text-muted-foreground">
                        {formatJDate(p.dueDate)} —{" "}
                        {formatMoney(p.amount - p.paidAmount)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            <Button type="submit" disabled={pending}>
              ذخیره اتصال‌ها
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
