"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { createAsset, updateAsset } from "@/app/actions/assets";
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
import { DecimalInput } from "@/components/decimal-input";
import { JalaliDateFields, selectCls } from "@/components/jalali-date-fields";
import { ASSET_KINDS, GOLD_FORMS, type Asset, type AssetKind, type GoldForm } from "@/db/schema";
import {
  ASSET_KIND_LABELS,
  GOLD_FORM_LABELS,
  KARATS,
  isCoin,
  quantityUnit,
} from "@/lib/asset-math";
import { isoToJalali, toFaDigits } from "@/lib/jalali";
import { cn } from "@/lib/utils";

function AssetFields({ asset }: { asset?: Asset }) {
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? "gold");
  const [goldForm, setGoldForm] = useState<GoldForm>(asset?.goldForm ?? "melted");
  const [hasDate, setHasDate] = useState(!!asset?.purchaseDate);
  const coin = kind === "gold" && isCoin(goldForm);

  return (
    <>
      <div className="grid gap-2">
        <Label>نوع دارایی</Label>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-[3px]">
          {ASSET_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cn(
                "h-8 rounded-md text-sm font-medium transition-colors",
                kind === k ? "bg-background text-foreground shadow-sm" : "text-foreground/60 hover:text-foreground",
              )}
            >
              {ASSET_KIND_LABELS[k]}
            </button>
          ))}
        </div>
        <input type="hidden" name="kind" value={kind} />
      </div>

      {kind === "gold" && (
        <div className={cn("grid gap-3", coin ? "grid-cols-1" : "grid-cols-2")}>
          <div className="grid gap-2">
            <Label>نوع طلا</Label>
            <select
              name="goldForm"
              className={selectCls}
              value={goldForm}
              onChange={(e) => setGoldForm(e.target.value as GoldForm)}
            >
              {GOLD_FORMS.map((f) => (
                <option key={f} value={f}>
                  {GOLD_FORM_LABELS[f]}
                </option>
              ))}
            </select>
          </div>
          {!coin && (
            <div className="grid gap-2">
              <Label>عیار</Label>
              <select name="karat" className={selectCls} defaultValue={asset?.karat ?? 18}>
                {KARATS.map((k) => (
                  <option key={k} value={k}>
                    {toFaDigits(k)} عیار
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label>عنوان</Label>
          <Input
            name="title"
            required
            defaultValue={asset?.title}
            placeholder={kind === "gold" ? "مثلاً النگو مادر" : "مثلاً کیف نوبیتکس"}
          />
        </div>
        <div className="grid gap-2">
          <Label>{coin ? "تعداد" : "مقدار"}</Label>
          <DecimalInput
            name="quantity"
            required
            defaultValue={asset?.quantity}
            unit={quantityUnit({ kind, goldForm: kind === "gold" ? goldForm : null })}
            placeholder={coin ? "۱" : kind === "btc" ? "0.01" : "۱۰"}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-2">
          <Label>قیمت خرید کل (اختیاری)</Label>
          <MoneyInput name="purchasePrice" defaultValue={asset?.purchasePrice ?? undefined} />
        </div>
        <div className="grid gap-2">
          <Label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={hasDate}
              onChange={(e) => setHasDate(e.target.checked)}
            />
            تاریخ خرید
          </Label>
          {hasDate ? (
            <JalaliDateFields
              name="purchaseDate"
              defaultValue={asset?.purchaseDate ? isoToJalali(asset.purchaseDate) : undefined}
            />
          ) : (
            <p className="text-xs leading-7 text-muted-foreground">
              نمودار از همان ابتدا این دارایی را حساب می‌کند.
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-2">
        <Label>یادداشت</Label>
        <Textarea name="notes" rows={2} defaultValue={asset?.notes ?? undefined} />
      </div>
    </>
  );
}

export function AssetForm() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus />
        دارایی جدید
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ثبت دارایی</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          action={(fd) =>
            startTransition(async () => {
              const res = await createAsset(fd);
              if (res?.error) toast.error(res.error);
              else {
                toast.success("دارایی ثبت شد");
                setOpen(false);
              }
            })
          }
        >
          <AssetFields />
          <Button type="submit" disabled={pending}>
            {pending ? "در حال ذخیره…" : "ثبت دارایی"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditAssetDialog({
  asset,
  open,
  onOpenChange,
}: {
  asset: Asset;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>ویرایش دارایی</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          action={(fd) =>
            startTransition(async () => {
              const res = await updateAsset(asset.id, fd);
              if (res?.error) toast.error(res.error);
              else {
                toast.success("دارایی به‌روزرسانی شد");
                onOpenChange(false);
              }
            })
          }
        >
          <AssetFields asset={asset} />
          <Button type="submit" disabled={pending}>
            {pending ? "در حال ذخیره…" : "ذخیره تغییرات"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
