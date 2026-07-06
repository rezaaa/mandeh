"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import {
  createReminder,
  toggleReminder,
  deleteReminder,
} from "@/app/actions/reminders";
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
import { JalaliDateFields } from "@/components/jalali-date-fields";

export function ReminderForm() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus />
        یادآور جدید
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>یادآور سفارشی</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          action={(fd) =>
            startTransition(async () => {
              const res = await createReminder(fd);
              if (res?.error) toast.error(res.error);
              else {
                toast.success("یادآور ثبت شد");
                setOpen(false);
              }
            })
          }
        >
          <div className="grid gap-2">
            <Label>عنوان</Label>
            <Input name="title" required placeholder="مثلاً تمدید بیمه" />
          </div>
          <div className="grid gap-2">
            <Label>تاریخ</Label>
            <JalaliDateFields name="dueDate" />
          </div>
          <div className="grid gap-2">
            <Label>یادداشت</Label>
            <Textarea name="note" rows={2} />
          </div>
          <Button type="submit" disabled={pending}>
            ثبت یادآور
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReminderRowActions({
  id,
  done,
}: {
  id: number;
  done: boolean;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-2 justify-end">
      <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={done}
          disabled={pending}
          className="size-4 accent-primary"
          onChange={(e) =>
            startTransition(async () => {
              await toggleReminder(id, e.target.checked);
            })
          }
        />
        انجام شد
      </label>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await deleteReminder(id);
            toast.success("یادآور حذف شد");
          })
        }
      >
        <Trash2 className="text-destructive" />
      </Button>
    </div>
  );
}
