import { Bitcoin, CircleDollarSign, Gem, Info, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AssetForm } from "@/components/asset-form";
import { AssetActions, RefreshQuotesButton } from "@/components/asset-actions";
import { AssetChart, type ChartSeries } from "@/components/asset-chart";
import { getAssetsPageData } from "@/lib/assets";
import {
  ASSET_KIND_LABELS,
  PRICE_SYMBOL_LABELS,
  assetSubtitle,
  quantityLabel,
} from "@/lib/asset-math";
import { SOURCE_LABELS } from "@/lib/price-sources";
import { formatMoney, formatNumber, toFaDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AssetKind, PriceSymbol } from "@/db/schema";

export const dynamic = "force-dynamic";

const kindStyle: Record<AssetKind, { icon: typeof Gem; tone: string; bar: string; color: string }> = {
  gold: {
    icon: Gem,
    tone: "bg-primary/10 text-primary ring-primary/20",
    bar: "bg-primary",
    color: "oklch(0.82 0.125 78)",
  },
  btc: {
    icon: Bitcoin,
    tone: "bg-orange-400/10 text-orange-300 ring-orange-400/20",
    bar: "bg-orange-400",
    color: "oklch(0.76 0.16 55)",
  },
  usdt: {
    icon: CircleDollarSign,
    tone: "bg-teal-400/10 text-teal-300 ring-teal-400/20",
    bar: "bg-teal-400",
    color: "oklch(0.78 0.12 186)",
  },
};

const TICKER: PriceSymbol[] = ["gold18", "coin_emami", "btc", "usdt"];

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "همین حالا";
  if (mins < 60) return `${toFaDigits(mins)} دقیقه پیش`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${toFaDigits(hours)} ساعت پیش`;
  return `${toFaDigits(Math.round(hours / 24))} روز پیش`;
}

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range } = await searchParams;
  const data = await getAssetsPageData(range);
  const { quotes } = data;
  const pnl = data.invested ? data.investedValue - data.invested : 0;
  const pnlPct = data.invested ? (pnl / data.invested) * 100 : 0;

  const series: ChartSeries[] = [
    { key: "total", label: "کل دارایی‌ها", color: "oklch(0.82 0.125 78)", points: data.totalSeries },
    ...data.assets.map((v) => ({
      key: `a${v.asset.id}`,
      label: v.asset.title,
      color: kindStyle[v.asset.kind].color,
      points: v.series,
    })),
  ];

  return (
    <div className="stagger space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-bold leading-tight">دارایی‌ها</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {toFaDigits(data.assets.length)} دارایی · طلا، بیت‌کوین و تتر به نرخ روز
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <RefreshQuotesButton />
          <AssetForm />
        </div>
      </header>

      {quotes.errors.length > 0 && Object.keys(quotes.quotes).length === 0 && (
        <Alert className="rounded-2xl border-red-400/30 bg-red-500/10 px-4 py-3 text-red-100">
          <Info className="text-red-400" />
          <AlertTitle className="font-bold">دسترسی به منابع قیمت ممکن نشد</AlertTitle>
          <AlertDescription className="text-red-200/75">{quotes.errors.join(" · ")}</AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 lg:grid-cols-5">
        <div className="surface-hero flex min-h-56 flex-col rounded-3xl p-6 md:p-7 lg:col-span-3">
          <div className="flex items-center gap-2.5 text-sm text-foreground/75">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/25">
              <Gem className="size-4.5" />
            </span>
            ارزش کل دارایی‌ها
          </div>
          <div className="mt-auto pt-8">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-4xl font-black leading-none tracking-tight text-primary tabular-fa drop-shadow-[0_0_24px_oklch(0.82_0.125_78/0.25)] md:text-5xl">
                {formatNumber(data.total)}
              </span>
              <span className="text-base font-medium text-foreground/55">تومان</span>
            </div>
            {data.invested > 0 && (
              <p
                className={cn(
                  "mt-3 flex items-center gap-1.5 text-sm tabular-fa",
                  pnl >= 0 ? "text-emerald-300" : "text-red-300",
                )}
              >
                {pnl >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                {pnl >= 0 ? "سود" : "زیان"} {formatMoney(Math.abs(pnl))} (٪{toFaDigits(Math.abs(pnlPct).toFixed(1))})
                <span className="text-muted-foreground">نسبت به قیمت خرید ثبت‌شده</span>
              </p>
            )}
            {data.total > 0 && (
              <div className="mt-6 space-y-2.5">
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
                  {(Object.keys(kindStyle) as AssetKind[])
                    .filter((k) => data.byKind[k] > 0)
                    .map((k) => (
                      <span
                        key={k}
                        className={cn("h-full rounded-full", kindStyle[k].bar)}
                        style={{ width: `${(data.byKind[k] / data.total) * 100}%` }}
                      />
                    ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                  {(Object.keys(kindStyle) as AssetKind[])
                    .filter((k) => data.byKind[k] > 0)
                    .map((k) => (
                      <span key={k} className="flex items-center gap-1.5">
                        <span className={cn("size-2 rounded-full", kindStyle[k].bar)} />
                        {ASSET_KIND_LABELS[k]}
                        <span className="font-bold text-foreground/85 tabular-fa">
                          ٪{toFaDigits(Math.round((data.byKind[k] / data.total) * 100))}
                        </span>
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base font-bold">
              نرخ‌های روز
              <span className="text-xs font-normal text-muted-foreground">
                به‌روزرسانی {timeAgo(quotes.fetchedAt)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-white/[0.06]">
            {TICKER.map((sym) => {
              const q = quotes.quotes[sym];
              return (
                <div key={sym} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <span className="block">{PRICE_SYMBOL_LABELS[sym]}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {q ? `منبع: ${SOURCE_LABELS[q.source] ?? q.source}` : "در دسترس نیست"}
                    </span>
                  </span>
                  <span className="font-bold tabular-fa">{q ? formatMoney(q.price) : "—"}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">روند ارزش</CardTitle>
        </CardHeader>
        <CardContent>
          <AssetChart series={series} range={data.range} />
          {data.assets.length > 0 && !data.backfilled && (
            <p className="mt-3 text-xs text-muted-foreground">
              تاریخچه قیمت دو سال اخیر در پس‌زمینه بارگیری می‌شود؛ چند دقیقه دیگر صفحه را تازه کنید.
            </p>
          )}
        </CardContent>
      </Card>

      {data.assets.length === 0 ? (
        <Card className="border border-dashed border-white/15 bg-transparent ring-0">
          <CardContent className="space-y-3 py-16 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Gem className="size-6" />
            </span>
            <p className="font-display text-2xl font-bold">هنوز دارایی‌ای ثبت نکرده‌اید</p>
            <p className="text-sm text-muted-foreground">
              طلای آب‌شده، زیورآلات، سکه، بیت‌کوین یا تتر خود را اضافه کنید تا ارزش روزشان را ببینید.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-2">
          <CardContent className="overflow-x-auto px-2 md:px-3">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right text-xs text-muted-foreground">دارایی</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">مقدار</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">قیمت واحد</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">ارزش روز</TableHead>
                  <TableHead className="text-right text-xs text-muted-foreground">سود / زیان</TableHead>
                  <TableHead className="text-left text-xs text-muted-foreground">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.assets.map(({ asset, value, unit, weightFallback }) => {
                  const style = kindStyle[asset.kind];
                  const Icon = style.icon;
                  const gain = asset.purchasePrice && value !== null ? value - asset.purchasePrice : null;
                  return (
                    <TableRow key={asset.id} className="hover:bg-white/[0.03]">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl ring-1", style.tone)}>
                            <Icon className="size-4" />
                          </span>
                          <span>
                            <span className="block font-medium">{asset.title}</span>
                            <span className="block text-xs text-muted-foreground">
                              {assetSubtitle(asset)}
                              {weightFallback && " · بر اساس وزن"}
                            </span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="tabular-fa">{quantityLabel(asset)}</TableCell>
                      <TableCell className="tabular-fa text-muted-foreground">
                        {unit !== null ? formatMoney(Math.round(unit)) : "—"}
                      </TableCell>
                      <TableCell className="tabular-fa font-bold">
                        {value !== null ? formatMoney(value) : "—"}
                      </TableCell>
                      <TableCell className="tabular-fa">
                        {gain === null ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <span className={gain >= 0 ? "text-emerald-300" : "text-red-300"}>
                            {gain >= 0 ? "+" : "−"}
                            {formatMoney(Math.abs(gain))}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-left">
                        <AssetActions asset={asset} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
