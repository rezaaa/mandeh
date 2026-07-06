import Link from "next/link";
import { Banknote, Coins, BadgePercent, CheckCircle2 } from "lucide-react";
import type { MonthSlice } from "@/lib/data";
import { formatCompactMoney, formatMoney, toFaDigits } from "@/lib/format";
import { cn } from "@/lib/utils";

const kindDots: Record<
  MonthSlice["kind"],
  { dot: string; wash: string; ring: string; icon: typeof Coins }
> = {
  plan: {
    dot: "oklch(0.54 0.2 24)",
    wash: "oklch(0.93 0.072 26)",
    ring: "oklch(0.64 0.17 24 / 0.5)",
    icon: Coins,
  },
  cheque: {
    dot: "oklch(0.5 0.16 235)",
    wash: "oklch(0.92 0.065 235)",
    ring: "oklch(0.59 0.13 235 / 0.5)",
    icon: Banknote,
  },
  annual_fee: {
    dot: "oklch(0.58 0.16 72)",
    wash: "oklch(0.94 0.085 78)",
    ring: "oklch(0.66 0.13 72 / 0.52)",
    icon: BadgePercent,
  },
};

const planPalette = [
  {
    dot: "oklch(0.53 0.2 24)",
    wash: "oklch(0.93 0.072 26)",
    ring: "oklch(0.63 0.17 24 / 0.54)",
  },
  {
    dot: "oklch(0.49 0.16 245)",
    wash: "oklch(0.92 0.066 242)",
    ring: "oklch(0.58 0.13 245 / 0.54)",
  },
  {
    dot: "oklch(0.5 0.18 306)",
    wash: "oklch(0.94 0.072 306)",
    ring: "oklch(0.61 0.14 306 / 0.5)",
  },
  {
    dot: "oklch(0.49 0.15 212)",
    wash: "oklch(0.92 0.066 214)",
    ring: "oklch(0.58 0.12 212 / 0.52)",
  },
  {
    dot: "oklch(0.57 0.15 78)",
    wash: "oklch(0.94 0.085 82)",
    ring: "oklch(0.67 0.13 78 / 0.52)",
  },
  {
    dot: "oklch(0.53 0.18 355)",
    wash: "oklch(0.94 0.072 355)",
    ring: "oklch(0.63 0.14 355 / 0.5)",
  },
];

const settledDot = "oklch(0.35 0.025 92)";
const settledWash = "oklch(0.925 0.014 88)";

function hashString(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) % 9973;
  }
  return hash;
}

function themeForSlice(slice: MonthSlice) {
  if (slice.kind === "plan") {
    return {
      ...planPalette[hashString(slice.key) % planPalette.length],
      icon: kindDots.plan.icon,
    };
  }

  if (slice.kind === "annual_fee") {
    return {
      dot: "oklch(0.63 0.17 74)",
      wash: "oklch(0.94 0.09 78)",
      ring: "oklch(0.66 0.13 74 / 0.54)",
      icon: kindDots.annual_fee.icon,
    };
  }

  return kindDots.cheque;
}

function bentoClass(share: number, index: number) {
  if (index === 0 || share >= 0.32) {
    return "min-h-44 md:col-span-6 md:row-span-3 md:min-h-0";
  }
  if (share >= 0.18) {
    return "min-h-36 md:col-span-4 md:row-span-2 md:min-h-0";
  }
  if (share >= 0.1) {
    return "min-h-32 md:col-span-3 md:row-span-2 md:min-h-0";
  }
  if (share >= 0.055) {
    return "min-h-28 md:col-span-3 md:row-span-1 md:min-h-0";
  }
  return "min-h-24 md:col-span-2 md:row-span-1 md:min-h-0";
}

/**
 * Dot-matrix treemap of this month's obligations.
 * Block area ~ share of the month total; paid blocks get a distinct settled treatment.
 */
export function DotMatrix({ slices }: { slices: MonthSlice[] }) {
  const total = slices.reduce((s, x) => s + x.amount, 0);
  if (!total) return null;
  const sortedSlices = [...slices].sort((a, b) => b.amount - a.amount);

  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-12 md:auto-rows-[5.25rem] md:grid-flow-dense">
      {sortedSlices.map((slice, i) => {
        const share = slice.amount / total;
        const pct = Math.round(share * 100);
        const settled = slice.openAmount === 0;
        const hero = i === 0 && share >= 0.34;
        const { dot, wash, ring, icon: Icon } = themeForSlice(slice);
        const color = settled ? settledDot : dot;
        const surface = settled ? settledWash : wash;
        const borderColor = settled ? "oklch(0.58 0.025 92 / 0.62)" : ring;
        const backgroundImage = settled
          ? `repeating-linear-gradient(135deg, color-mix(in oklch, ${color} 10%, transparent) 0 1px, transparent 1px 12px),
             linear-gradient(135deg, color-mix(in oklch, ${color} 8%, transparent), transparent 64%),
             radial-gradient(circle at 86% 18%, color-mix(in oklch, white 64%, transparent), transparent 28%)`
          : `linear-gradient(135deg, color-mix(in oklch, ${color} 18%, transparent), transparent 62%),
             radial-gradient(circle at 82% 12%, color-mix(in oklch, white 48%, transparent), transparent 24%)`;

        return (
          <Link
            key={slice.key}
            href={slice.href}
            style={{
              borderColor,
              backgroundColor: surface,
              backgroundImage,
              backgroundSize: "100% 100%",
              backgroundPosition: "0 0",
            }}
            className={cn(
              "group relative grow overflow-hidden rounded-lg border transition-all",
              "hover:-translate-y-0.5 hover:shadow-sm hover:brightness-[0.99]",
              settled &&
                "shadow-[0_14px_34px_-30px_oklch(0.32_0.025_92)] ring-2 ring-stone-500/20",
              bentoClass(share, i),
            )}
          >
            <span
              className={cn(
                "absolute top-2 start-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-lg border bg-card/95 px-2 py-1 shadow-xs backdrop-blur-sm",
                hero && "px-3 py-1.5",
                settled && "border-stone-800/25 bg-stone-950 text-stone-50 shadow-sm",
              )}
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: settled ? "oklch(0.78 0.12 78)" : color }}
              />
              <span className={cn("truncate text-xs font-bold", hero && "text-sm")}>
                {toFaDigits(slice.label)}
              </span>
              <span
                className={cn(
                  "shrink-0 text-[11px] text-muted-foreground tabular-fa",
                  settled && "text-stone-100/80",
                )}
              >
                {formatCompactMoney(slice.amount)}
              </span>
            </span>

            <span
              className={cn(
                "absolute bottom-2 start-2 grid place-items-center rounded-lg border bg-card/95 shadow-xs",
                hero ? "size-10" : "size-8",
                settled && "border-stone-700/25 bg-stone-950 text-stone-50",
              )}
              style={
                settled
                  ? undefined
                  : {
                      borderColor: ring,
                      color,
                    }
              }
            >
              {settled ? (
                <CheckCircle2 className={cn("text-stone-100", hero ? "size-5" : "size-4")} />
              ) : (
                <Icon className={cn(hero ? "size-5" : "size-4")} />
              )}
            </span>

            <span
              className={cn(
                "absolute end-2 bottom-2 rounded-lg border bg-card/95 px-2 py-1 text-[11px] font-bold text-muted-foreground shadow-xs tabular-fa",
                settled &&
                  "border-stone-700/25 bg-stone-950 text-stone-50",
              )}
              style={
                settled
                  ? undefined
                  : {
                      borderColor: ring,
                      color,
                    }
              }
            >
              {settled ? "پرداخت شده" : `٪${toFaDigits(pct)}`}
            </span>

            {/* exact amount on hover, like the reference tooltip */}
            <span className="pointer-events-none absolute bottom-2 end-2 rounded-lg border bg-foreground px-2.5 py-1.5 text-xs font-bold text-background opacity-0 shadow-md transition-opacity group-hover:opacity-100 tabular-fa">
              {settled ? "تسویه شده · " : slice.openAmount !== slice.amount ? "باقی‌مانده · " : ""}
              {formatMoney(settled ? slice.amount : slice.openAmount)}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
