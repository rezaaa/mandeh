"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { Banknote, Coins, BadgePercent, CheckCircle2 } from "lucide-react";
import type { MonthSlice } from "@/lib/data";
import { formatCompactMoney, formatMoney, toFaDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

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

const settledDot = "oklch(0.47 0.13 152)";
const settledWash = "oklch(0.925 0.055 148)";
const settledRing = "oklch(0.58 0.13 152 / 0.55)";
const canvasHeight = 38;
const tileGapPx = 3;

type TreemapRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

type TreemapItem = {
  area: number;
  slice: MonthSlice;
};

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

function worstAspect(row: TreemapItem[], side: number) {
  if (!row.length) return Number.POSITIVE_INFINITY;
  const sum = row.reduce((total, item) => total + item.area, 0);
  const min = Math.min(...row.map((item) => item.area));
  const max = Math.max(...row.map((item) => item.area));
  const sideSquared = side * side;
  const sumSquared = sum * sum;

  return Math.max((sideSquared * max) / sumSquared, sumSquared / (sideSquared * min));
}

function layoutRow(
  row: TreemapItem[],
  canvas: TreemapRect,
  rects: Array<{ slice: MonthSlice; rect: TreemapRect }>,
) {
  const area = row.reduce((total, item) => total + item.area, 0);

  if (canvas.w >= canvas.h) {
    const width = area / canvas.h;
    let y = canvas.y;

    for (const item of row) {
      const height = item.area / width;
      rects.push({ slice: item.slice, rect: { x: canvas.x, y, w: width, h: height } });
      y += height;
    }

    canvas.x += width;
    canvas.w -= width;
    return;
  }

  const height = area / canvas.w;
  let x = canvas.x;

  for (const item of row) {
    const width = item.area / height;
    rects.push({ slice: item.slice, rect: { x, y: canvas.y, w: width, h: height } });
    x += width;
  }

  canvas.y += height;
  canvas.h -= height;
}

function buildTreemap(slices: MonthSlice[]) {
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);
  const canvas = { x: 0, y: 0, w: 100, h: canvasHeight };
  const scale = (canvas.w * canvas.h) / total;
  const items = slices.map((slice) => ({ slice, area: slice.amount * scale }));
  const rects: Array<{ slice: MonthSlice; rect: TreemapRect }> = [];
  const row: TreemapItem[] = [];

  for (const item of items) {
    const side = Math.min(canvas.w, canvas.h);
    if (!row.length || worstAspect([...row, item], side) <= worstAspect(row, side)) {
      row.push(item);
      continue;
    }

    layoutRow(row, canvas, rects);
    row.length = 0;
    row.push(item);
  }

  if (row.length) layoutRow(row, canvas, rects);
  return rects;
}

function rectStyle(rect: TreemapRect): CSSProperties {
  return {
    insetInlineStart: `calc(${rect.x}% + ${tileGapPx}px)`,
    top: `calc(${rect.y / canvasHeight * 100}% + ${tileGapPx}px)`,
    width: `calc(${rect.w}% - ${tileGapPx * 2}px)`,
    height: `calc(${rect.h / canvasHeight * 100}% - ${tileGapPx * 2}px)`,
  };
}

function kindLabel(kind: MonthSlice["kind"]) {
  if (kind === "cheque") return "چک";
  if (kind === "annual_fee") return "کارمزد سالانه";
  return "قسط";
}

function statusLabel(slice: MonthSlice) {
  if (slice.openAmount === 0) return "پرداخت شده";
  if (slice.openAmount < slice.amount) return "بخشی پرداخت شده";
  return "باز";
}

function SlicePopover({
  slice,
  pct,
  color,
  settled,
}: {
  slice: MonthSlice;
  pct: number;
  color: string;
  settled: boolean;
}) {
  const paidAmount = slice.amount - slice.openAmount;

  return (
    <PopoverContent
      side="top"
      align="center"
      sideOffset={7}
      className="w-64 gap-2.5 rounded-md p-2.5"
    >
      <PopoverHeader className="gap-1">
        <PopoverTitle className="flex items-center gap-1.5 text-xs font-black">
          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          <span className="min-w-0 truncate">{toFaDigits(slice.label)}</span>
        </PopoverTitle>
        <div className="text-lg font-black leading-none tabular-fa">
          {formatMoney(slice.amount)}
        </div>
      </PopoverHeader>

      <div className="grid gap-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">نوع</span>
          <span className="font-bold">{kindLabel(slice.kind)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">سهم از ماه</span>
          <span className="font-black tabular-fa">٪{toFaDigits(pct)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">پرداخت شده</span>
          <span className="font-bold tabular-fa">{formatMoney(paidAmount)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">باقی‌مانده</span>
          <span className="font-black tabular-fa">
            {formatMoney(settled ? 0 : slice.openAmount)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-2">
        <span
          className={cn(
            "rounded-sm px-1.5 py-0.5 text-[11px] font-bold",
            settled ? "bg-stone-950 text-stone-50" : "bg-muted text-muted-foreground",
          )}
        >
          {statusLabel(slice)}
        </span>
        <Link href={slice.href} className="text-xs font-black text-primary hover:underline">
          مشاهده جزئیات
        </Link>
      </div>
    </PopoverContent>
  );
}

/**
 * Dot-matrix treemap of this month's obligations.
 * Block area ~ share of the month total; paid blocks get a distinct settled treatment.
 */
export function DotMatrix({ slices }: { slices: MonthSlice[] }) {
  const total = slices.reduce((s, x) => s + x.amount, 0);
  if (!total) return null;
  const sortedSlices = [...slices].sort((a, b) => b.amount - a.amount);
  const rects = buildTreemap(sortedSlices);

  return (
    <>
      <div className="relative hidden min-h-[17rem] overflow-hidden rounded-lg bg-card/20 md:block md:aspect-[50/19] lg:min-h-[19rem]">
        {rects.map(({ slice, rect }) => {
          const share = slice.amount / total;
          const pct = Math.round(share * 100);
          const settled = slice.openAmount === 0;
          const showHorizontalText = rect.w >= 13 && rect.h >= 8;
          const showVerticalText = !showHorizontalText && rect.w >= 6 && rect.h >= 14;
          const showText = showHorizontalText || showVerticalText;
          const showValue = showHorizontalText && rect.w >= 18 && rect.h >= 10;
          const micro = rect.w < 8 || rect.h < 6;
          const verticalContentWidth = Math.max(92, Math.min(132, rect.h * 5.2));
          const { dot, wash, ring, icon: Icon } = themeForSlice(slice);
          const TileIcon = settled ? CheckCircle2 : Icon;
          const color = settled ? settledDot : dot;
          const surface = settled ? settledWash : wash;
          const borderColor = settled
            ? settledRing
            : `color-mix(in oklch, ${color} 54%, oklch(1 0 0 / 0.7))`;
          const backgroundImage = settled
            ? `linear-gradient(180deg, color-mix(in oklch, white 54%, ${surface}), ${surface}),
               radial-gradient(circle at 18% 12%, oklch(1 0 0 / 0.72), transparent 34%),
               radial-gradient(circle at 86% 88%, color-mix(in oklch, ${settledDot} 18%, transparent), transparent 38%)`
            : `linear-gradient(180deg, color-mix(in oklch, white 58%, ${surface}), ${surface}),
               radial-gradient(circle at 18% 14%, oklch(1 0 0 / 0.58), transparent 34%)`;

          return (
            <Popover key={slice.key}>
              <PopoverTrigger
                aria-label={`${slice.label}، ${formatMoney(slice.amount)}`}
                style={{
                  ...rectStyle(rect),
                  borderColor,
                  backgroundColor: surface,
                  backgroundImage,
                  backgroundSize: "100% 100%",
                  backgroundPosition: "0 0",
                  boxShadow:
                    settled
                      ? "0 16px 34px -26px oklch(0.48 0.13 152 / 0.82), inset 0 1px 0 oklch(1 0 0 / 0.72)"
                      : "0 12px 26px -24px oklch(0.24 0.03 120 / 0.72), inset 0 1px 0 oklch(1 0 0 / 0.58)",
                }}
                className={cn(
                  "group absolute overflow-hidden rounded-md border text-start transition-all duration-200",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  "hover:z-10 hover:-translate-y-px hover:brightness-[1.01]",
                  settled && "ring-1 ring-emerald-600/25",
                )}
              >
                <span
                  className={cn(
                    "absolute inset-3 flex min-w-0 flex-col",
                    !showText && "inset-2 items-center justify-center",
                    showVerticalText && "inset-0 items-center justify-center",
                  )}
                >
                  {!showText ? (
                    <span
                      className={cn(
                        "grid rounded-sm border shadow-xs backdrop-blur-sm",
                        micro ? "size-5" : "size-7",
                        settled ? "bg-emerald-950 text-emerald-50" : "bg-card/80",
                      )}
                      style={settled ? { borderColor: settledRing } : { borderColor: ring }}
                    >
                      <TileIcon
                        className={cn("m-auto", micro ? "size-3" : "size-4")}
                        style={settled ? undefined : { color }}
                      />
                    </span>
                  ) : showVerticalText ? (
                    <>
                      <span
                        className={cn(
                          "absolute top-3 grid size-6 shrink-0 place-items-center rounded-sm shadow-xs backdrop-blur-sm",
                          settled ? "bg-emerald-950 text-emerald-50" : "bg-card/65",
                        )}
                        style={settled ? undefined : { color }}
                      >
                        <TileIcon className="size-3.5" />
                      </span>
                      <span
                        className={cn(
                          "absolute left-1/2 top-[64%] flex -translate-x-1/2 -translate-y-1/2 rotate-90 flex-col items-end gap-1.5 text-end",
                          settled ? "text-emerald-950" : "text-foreground",
                        )}
                        style={{ width: verticalContentWidth }}
                      >
                        <span className="block w-full truncate text-[11px] font-black leading-4">
                          {toFaDigits(slice.label)}
                        </span>
                        <span
                          className={cn(
                            "block w-full truncate text-[10px] font-semibold leading-3 tabular-fa",
                            settled ? "text-emerald-900/70" : "text-muted-foreground",
                          )}
                        >
                          {formatCompactMoney(slice.amount)}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-sm shadow-xs backdrop-blur-sm",
                          settled ? "bg-emerald-950 text-emerald-50" : "bg-card/65",
                        )}
                        style={settled ? undefined : { color }}
                      >
                        <TileIcon className="size-3.5" />
                      </span>
                      <span className="mt-auto min-w-0">
                        <span
                          className={cn(
                            "block truncate text-[11px] font-black leading-4",
                            settled ? "text-emerald-950" : "text-foreground",
                          )}
                        >
                          {toFaDigits(slice.label)}
                        </span>
                        {showValue && (
                          <span
                            className={cn(
                              "block truncate text-[10px] font-semibold leading-4 tabular-fa",
                              settled ? "text-emerald-900/70" : "text-muted-foreground",
                            )}
                          >
                            {formatCompactMoney(slice.amount)}
                          </span>
                        )}
                      </span>
                    </>
                  )}
                </span>
              </PopoverTrigger>
              <SlicePopover slice={slice} pct={pct} color={color} settled={settled} />
            </Popover>
          );
        })}
      </div>

      <div className="grid gap-1.5 md:hidden">
        {sortedSlices.map((slice) => {
          const share = slice.amount / total;
          const pct = Math.round(share * 100);
          const settled = slice.openAmount === 0;
          const { dot, wash, ring, icon: Icon } = themeForSlice(slice);
          const RowIcon = settled ? CheckCircle2 : Icon;
          const color = settled ? settledDot : dot;
          const surface = settled ? settledWash : wash;

          return (
            <Popover key={slice.key}>
              <PopoverTrigger
                className={cn(
                  "flex min-h-12 w-full items-center gap-2 rounded-md border px-2.5 py-2 text-start",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  settled && "border-stone-800/25 text-stone-950",
                )}
                style={{
                  borderColor: settled ? settledRing : ring,
                  backgroundColor: surface,
                  backgroundImage: `linear-gradient(180deg, color-mix(in oklch, white 58%, ${surface}), ${surface})`,
                  boxShadow: settled
                    ? "0 12px 28px -24px oklch(0.48 0.13 152 / 0.82)"
                    : undefined,
                }}
              >
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-sm border",
                    settled ? "bg-emerald-950 text-emerald-50" : "bg-card/80",
                  )}
                  style={settled ? { borderColor: settledRing } : { borderColor: ring, color }}
                >
                  <RowIcon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-bold">
                    {toFaDigits(slice.label)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {statusLabel(slice)}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-black tabular-fa">
                  {formatCompactMoney(slice.amount)}
                </span>
              </PopoverTrigger>
              <SlicePopover slice={slice} pct={pct} color={color} settled={settled} />
            </Popover>
          );
        })}
      </div>
    </>
  );
}
