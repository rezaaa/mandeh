"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { updatePlanTitle } from "@/app/actions/plans";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function EditPlanTitleButton({
  planId,
  title,
}: {
  planId: number;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => {
          setDraftTitle(title);
          setOpen(true);
        }}
      >
        <Pencil />
        ویرایش عنوان
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ویرایش عنوان طرح</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            action={(fd) =>
              startTransition(async () => {
                const res = await updatePlanTitle(
                  planId,
                  String(fd.get("title") ?? ""),
                );
                if (res?.error) toast.error(res.error);
                else {
                  toast.success("عنوان به‌روزرسانی شد");
                  setOpen(false);
                }
              })
            }
          >
            <div className="grid gap-2">
              <Label htmlFor="plan-title-edit">عنوان</Label>
              <Input
                id="plan-title-edit"
                name="title"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={pending}>
              ذخیره تغییرات
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
