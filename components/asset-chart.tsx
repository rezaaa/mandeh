"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { CHART_RANGES, type ChartRangeKey, type SeriesPoint } from "@/lib/asset-math";
import { formatCompactMoney, formatMoney } from "@/lib/format";
import { J_MONTHS, isoToJalali, toFaDigits } from "@/lib/jalali";
import { selectCls } from "@/components/jalali-date-fields";
import { cn } from "@/lib/utils";

export type ChartSeries = { key: string; label: string; color: string; points: SeriesPoint[] };

const H = 240;
const EMPTY: SeriesPoint[] = [];
const PAD = { top: 14, right: 12, bottom: 26, left: 8 };
const Y_LABEL_W = 64;

/** 4 "nice" horizontal gridlines spanning the data. */
function niceTicks(min: number, max: number, n = 4): number[] {
  if (max <= min) return [min];
  const raw = (max - min) / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(min / step) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step / 2; v += step) out.push(v);
  return out;
}

function xLabel(date: string, longRange: boolean) {
  const { jy, jm, jd } = isoToJalali(date);
  return longRange ? `${J_MONTHS[jm - 1]} ${toFaDigits(jy)}` : `${toFaDigits(jd)} ${J_MONTHS[jm - 1]}`;
}

function fullDate(date: string) {
  const { jy, jm, jd } = isoToJalali(date);
  return `${toFaDigits(jd)} ${J_MONTHS[jm - 1]} ${toFaDigits(jy)}`;
}

/** Single-series line + area chart with crosshair tooltip. Rendered in plain SVG. */
export function AssetChart({ series, range }: { series: ChartSeries[]; range: ChartRangeKey }) {
  const [key, setKey] = useState(series[0]?.key ?? "");
  const current = series.find((s) => s.key === key) ?? series[0];
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const points = current?.points ?? EMPTY;
  const geom = useMemo(() => {
    if (points.length < 2) return null;
    const values = points.map((p) => p.value);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const pad = (hi - lo || hi || 1) * 0.08;
    const ticks = niceTicks(Math.max(0, lo - pad), hi + pad);
    const yMin = ticks[0];
    const yMax = ticks[ticks.length - 1];
    const x0 = PAD.left;
    const x1 = width - PAD.right - Y_LABEL_W;
    const y0 = PAD.top;
    const y1 = H - PAD.bottom;
    const sx = (i: number) => x0 + ((x1 - x0) * i) / (points.length - 1);
    const sy = (v: number) => y1 - ((y1 - y0) * (v - yMin)) / (yMax - yMin || 1);
    const d = points.map((p, i) => `${i ? "L" : "M"}${sx(i).toFixed(1)},${sy(p.value).toFixed(1)}`).join("");
    const area = `${d}L${sx(points.length - 1).toFixed(1)},${y1}L${x0},${y1}Z`;
    const labelCount = Math.max(2, Math.min(6, Math.floor((x1 - x0) / 110), points.length));
    const xIdx = Array.from({ length: labelCount }, (_, k) =>
      Math.round((k * (points.length - 1)) / (labelCount - 1 || 1)),
    );
    return { ticks, sx, sy, d, area, x0, x1, y1, xIdx };
  }, [points, width]);

  const longRange = range === "1y" || range === "2y";
  const first = points[0]?.value ?? 0;
  const last = points[points.length - 1]?.value ?? 0;
  const delta = first ? ((last - first) / first) * 100 : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <nav className="inline-flex h-8 items-center rounded-lg bg-muted p-[3px] text-xs">
            {CHART_RANGES.map((r) => (
              <Link
                key={r.key}
                href={`/assets?range=${r.key}`}
                scroll={false}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  r.key === range ? "bg-background text-foreground shadow-sm" : "text-foreground/60 hover:text-foreground",
                )}
              >
                {r.label}
              </Link>
            ))}
          </nav>
        </div>
        {series.length > 1 && (
          <select
            aria-label="نمودار"
            className={cn(selectCls, "h-8 w-auto text-xs")}
            value={current?.key}
            onChange={(e) => setKey(e.target.value)}
          >
            {series.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {points.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-2xl font-black tabular-fa text-foreground">{formatMoney(last)}</span>
          {points.length > 1 && (
            <span
              className={cn(
                "text-xs font-bold tabular-fa",
                delta >= 0 ? "text-emerald-300" : "text-red-300",
              )}
            >
              {delta >= 0 ? "▲" : "▼"} ٪{toFaDigits(Math.abs(delta).toFixed(1))} در این بازه
            </span>
          )}
        </div>
      )}

      <div ref={wrapRef} className="relative w-full select-none" dir="ltr">
        {!geom ? (
          <div className="grid h-[240px] place-items-center text-sm text-muted-foreground">
            هنوز داده‌ای برای این بازه نیست؛ تاریخچه قیمت در حال جمع‌آوری است.
          </div>
        ) : (
          <>
            <svg
              width={width}
              height={H}
              className="block overflow-visible"
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const t = (x - geom.x0) / (geom.x1 - geom.x0);
                setHover(Math.max(0, Math.min(points.length - 1, Math.round(t * (points.length - 1)))));
              }}
              onPointerLeave={() => setHover(null)}
            >
              <defs>
                <linearGradient id={`fill-${current.key}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={current.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={current.color} stopOpacity="0" />
                </linearGradient>
              </defs>
              {geom.ticks.map((t) => (
                <g key={t}>
                  <line
                    x1={geom.x0}
                    x2={geom.x1}
                    y1={geom.sy(t)}
                    y2={geom.sy(t)}
                    stroke="currentColor"
                    className="text-foreground/10"
                    strokeDasharray="2 4"
                  />
                  <text
                    x={geom.x1 + 8}
                    y={geom.sy(t) + 4}
                    fontSize="11"
                    className="fill-muted-foreground tabular-fa"
                  >
                    {formatCompactMoney(t)}
                  </text>
                </g>
              ))}
              {geom.xIdx.map((i) => (
                <text
                  key={i}
                  x={geom.sx(i)}
                  y={H - 8}
                  fontSize="11"
                  textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
                  className="fill-muted-foreground"
                >
                  {xLabel(points[i].date, longRange)}
                </text>
              ))}
              <path d={geom.area} fill={`url(#fill-${current.key})`} />
              <path d={geom.d} fill="none" stroke={current.color} strokeWidth="2" strokeLinejoin="round" />
              {hover !== null && (
                <g>
                  <line
                    x1={geom.sx(hover)}
                    x2={geom.sx(hover)}
                    y1={PAD.top}
                    y2={geom.y1}
                    stroke="currentColor"
                    className="text-foreground/25"
                  />
                  <circle
                    cx={geom.sx(hover)}
                    cy={geom.sy(points[hover].value)}
                    r="4.5"
                    fill={current.color}
                    stroke="var(--card)"
                    strokeWidth="2"
                  />
                </g>
              )}
            </svg>
            {hover !== null && (
              <div
                dir="rtl"
                className="pointer-events-none absolute top-0 z-10 rounded-lg border border-white/10 bg-popover/95 px-3 py-2 text-xs shadow-lg backdrop-blur"
                style={{
                  left: Math.min(Math.max(geom.sx(hover) - 80, 0), width - 170),
                }}
              >
                <div className="text-muted-foreground">{fullDate(points[hover].date)}</div>
                <div className="mt-0.5 font-bold tabular-fa text-foreground">{formatMoney(points[hover].value)}</div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
