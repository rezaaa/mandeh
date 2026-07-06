"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deletePlan } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";

export function DeletePlanButton({
  planId,
  title,
}: {
  planId: number;
  title: string;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="text-destructive" />
        حذف طرح
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="حذف طرح"
        description={`طرح «${title}» و همه اقساط آن برای همیشه حذف می‌شوند.`}
        confirmLabel="حذف طرح"
        pending={pending}
        onConfirm={() =>
          startTransition(async () => {
            await deletePlan(planId);
            toast.success("طرح حذف شد");
            router.push("/plans");
          })
        }
      />
    </>
  );
}
