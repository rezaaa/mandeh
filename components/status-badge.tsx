import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  CHEQUE_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";

const chequeStyles: Record<string, string> = {
  pending: "bg-white/[0.04] text-foreground/80 border-white/10",
  deposited: "bg-sky-400/10 text-sky-300 border-sky-400/25",
  paid: "bg-emerald-400/10 text-emerald-300 border-emerald-400/25",
  bounced: "bg-red-400/12 text-red-300 border-red-400/30",
  cancelled: "bg-muted text-muted-foreground border-transparent line-through",
};

export function ChequeStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", chequeStyles[status])}>
      {CHEQUE_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

const paymentStyles: Record<string, string> = {
  pending: "bg-white/[0.04] text-foreground/80 border-white/10",
  partial: "bg-amber-400/10 text-amber-300 border-amber-400/25",
  paid: "bg-emerald-400/10 text-emerald-300 border-emerald-400/25",
  overdue: "bg-red-400/12 text-red-300 border-red-400/30",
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
