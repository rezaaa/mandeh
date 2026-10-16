"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { deleteAsset, refreshQuotes } from "@/app/actions/assets";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EditAssetDialog } from "@/components/asset-form";
import type { Asset } from "@/db/schema";
import { cn } from "@/lib/utils";

export function AssetActions({ asset }: { asset: Asset }) {
  const [pending, startTransition] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Pencil />
            ویرایش
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 />
            حذف دارایی
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditAssetDialog asset={asset} open={editOpen} onOpenChange={setEditOpen} />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="حذف دارایی"
        description={`«${asset.title}» از فهرست دارایی‌ها حذف می‌شود.`}
        confirmLabel="حذف دارایی"
        pending={pending}
        onConfirm={() =>
          startTransition(async () => {
            const res = await deleteAsset(asset.id);
            if (res?.error) toast.error(res.error);
            else {
              toast.success("دارایی حذف شد");
              setDeleteOpen(false);
            }
          })
        }
      />
    </>
  );
}

export function RefreshQuotesButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await refreshQuotes();
          if (res?.error) toast.error(res.error);
          else if (res.errors?.length) toast.warning(`قیمت‌ها به‌روز شد؛ برخی منابع پاسخ ندادند`);
          else toast.success("قیمت‌ها به‌روز شد");
        })
      }
    >
      <RefreshCw className={cn(pending && "animate-spin")} />
      به‌روزرسانی قیمت‌ها
    </Button>
  );
}
