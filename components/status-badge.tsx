import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  CHEQUE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";

const chequeStyles: Record<string, string> = {
  pending: "bg-secondary text-secondary-foreground",
  deposited: "bg-sky-100 text-sky-800 border-sky-200",
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  bounced: "bg-red-100 text-red-800 border-red-200",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export function ChequeStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", chequeStyles[status])}>
      {CHEQUE_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

const paymentStyles: Record<string, string> = {
  pending: "bg-secondary text-secondary-foreground",
  partial: "bg-amber-100 text-amber-800 border-amber-200",
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  overdue: "bg-red-100 text-red-800 border-red-200",
};

export function PaymentStatusBadge({
  status,
}: {
  status: "pending" | "partial" | "paid" | "overdue";
}) {
  const label =
    status === "overdue" ? "معوق" : PAYMENT_STATUS_LABELS[status] ?? status;
  return (
    <Badge variant="outline" className={cn("font-medium", paymentStyles[status])}>
      {label}
    </Badge>
  );
}
