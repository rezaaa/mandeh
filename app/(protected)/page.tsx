import Link from "next/link";
import {
  Banknote,
  Coins,
  Wallet,
  AlertTriangle,
  BellRing,
  CalendarClock,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DotMatrix } from "@/components/dot-matrix";
import { getDashboardData, getReminderFeed, type FeedItem } from "@/lib/data";
import { formatMoney, formatNumber, toFaDigits } from "@/lib/format";
import {
  formatJDate,
  formatJMonth,
  J_WEEKDAYS,
  jWeekdayIndex,
  todayISO,
} from "@/lib/jalali";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const feedStyles: Record<FeedItem["kind"], { dot: string; label: string }> = {
  payment: { dot: "bg-teal-400 ring-teal-400/15", label: "قسط" },
  cheque: { dot: "bg-sky-400 ring-sky-400/15", label: "چک" },
  annual_fee: { dot: "bg-orange-400 ring-orange-400/15", label: "کارمزد سالانه" },
  custom: { dot: "bg-violet-400 ring-violet-400/15", label: "یادآور" },
  bounced: { dot: "bg-red-500 ring-red-500/20", label: "چک برگشتی" },
};

function daysLabel(days: number) {
  if (days < 0) return `${toFaDigits(Math.abs(days))} روز گذشته`;
  if (days === 0) return "امروز";
  if (days === 1) return "فردا";
  return `${toFaDigits(days)} روز دیگر`;
}

export default async function DashboardPage() {
  const [data, feed] = await Promise.all([getDashboardData(), getReminderFeed()]);
  const { totals, jToday } = data;
  const today = todayISO();

  const totalThisMonth = totals.installmentsThisMonth + totals.chequesThisMonth;
  const installmentShare = totalThisMonth
    ? Math.round((totals.installmentsThisMonth / totalThisMonth) * 100)
    : 0;

  const stats = [
    {
      title: "کل سررسید این ماه",
      amount: totalThisMonth,
      sub: formatJMonth(jToday.jy, jToday.jm),
      icon: Wallet,
      tone: "bg-primary/10 text-primary ring-primary/20",
    },
    {
      title: "اقساط این ماه",
      amount: totals.installmentsThisMonth,
      sub: `${toFaDigits(totals.installmentsThisMonthCount)} قسط باز`,
      icon: Coins,
      tone: "bg-teal-400/10 text-teal-300 ring-teal-400/20",
    },
    {
      title: "چک‌های این ماه",
      amount: totals.chequesThisMonth,
      sub: `${toFaDigits(totals.chequesThisMonthCount)} برگ چک`,
      icon: Banknote,
      tone: "bg-sky-400/10 text-sky-300 ring-sky-400/20",
    },
    {
      title: "معوقات",
      amount: totals.overdueAmount,
      sub: `${toFaDigits(totals.overdueCount)} مورد معوق`,
      icon: AlertTriangle,
      tone: totals.overdueCount
        ? "bg-red-400/12 text-red-300 ring-red-400/25"
        : "bg-white/[0.04] text-muted-foreground ring-white/10",
    },
  ];

  return (
    <div className="stagger space-y-8">
      <header>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
          {J_WEEKDAYS[jWeekdayIndex(today)]}، {formatJDate(today)}
        </p>
        <h1 className="font-display mt-2 text-5xl font-bold leading-tight">داشبورد</h1>
      </header>

      {data.bouncedCheques.length > 0 && (
        <Alert className="rounded-2xl border-red-400/30 bg-red-500/10 px-4 py-3 text-red-100">
          <AlertTriangle className="text-red-400" />
          <AlertTitle className="font-bold">چک برگشتی نیاز به پیگیری دارد</AlertTitle>
          <AlertDescription className="text-red-200/75">
            {toFaDigits(data.bouncedCheques.length)} برگ چک برگشتی دارید —{" "}
            <Link href="/cheques" className="font-medium text-red-100">
              مشاهده چک‌ها
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="surface-hero col-span-2 flex min-h-64 flex-col rounded-3xl p-6 md:p-7 lg:row-span-2">
          <div className="flex items-center gap-2.5 text-sm text-foreground/75">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/25">
              <CalendarClock className="size-4.5" />
            </span>
            نقدینگی لازم تا پایان ماه
          </div>

          <div className="mt-auto pt-10">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-4xl font-black leading-none tracking-tight text-primary tabular-fa drop-shadow-[0_0_24px_oklch(0.82_0.125_78/0.25)] md:text-5xl">
                {formatNumber(totals.cashNeeded)}
              </span>
              <span className="text-base font-medium text-foreground/55">تومان</span>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              تا پایان {formatJMonth(jToday.jy, jToday.jm)}
            </p>

            {totalThisMonth > 0 && (
              <div className="mt-7 space-y-2.5">
                <div className="flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <span
                    className="h-full rounded-full bg-teal-400 shadow-[0_0_12px_oklch(0.78_0.13_182/0.6)]"
                    style={{ width: `${installmentShare}%` }}
                  />
                  <span
                    className="h-full bg-sky-400/80"
                    style={{ width: `${100 - installmentShare}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-teal-400" />
                    اقساط
                    <span className="font-bold text-foreground/85 tabular-fa">
                      ٪{toFaDigits(installmentShare)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-sky-400" />
                    چک‌ها
                    <span className="font-bold text-foreground/85 tabular-fa">
                      ٪{toFaDigits(100 - installmentShare)}
                    </span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {stats.map(({ title, amount, sub, icon: Icon, tone }) => (
          <Card key={title} className="py-0">
            <CardContent className="flex h-full flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-[13px] leading-5 text-muted-foreground">{title}</span>
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl ring-1", tone)}>
                  <Icon className="size-4.5" />
                </span>
              </div>
              <div className="mt-auto pt-5">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  <span className="text-lg font-black leading-none tabular-fa sm:text-2xl">
                    {formatNumber(amount)}
                  </span>
                  <span className="text-xs text-muted-foreground">تومان</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {data.monthBreakdown.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-end justify-between gap-4">
            <div>
              <CardTitle className="text-2xl font-bold">
                ترکیب تعهدات {formatJMonth(jToday.jy, jToday.jm)}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                اندازه‌ی هر خانه، سهم آن از جمع ماه است
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-sm font-black tabular-fa">
              {formatMoney(data.monthBreakdown.reduce((s, x) => s + x.amount, 0))}
            </span>
          </CardHeader>
          <CardContent>
            <DotMatrix slices={data.monthBreakdown} />
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-2xl font-bold">
              <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                <Sparkles className="size-4" />
              </span>
              پیشِ رو
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="7">
              <TabsList>
                <TabsTrigger value="7" className="px-3">۷ روز آینده</TabsTrigger>
                <TabsTrigger value="30" className="px-3">۳۰ روز آینده</TabsTrigger>
              </TabsList>
              {(["7", "30"] as const).map((key) => {
                const bucket = key === "7" ? data.upcoming7 : data.upcoming30;
                const rows = [
                  ...bucket.payments.map((p) => ({
                    id: `p${p.id}`,
                    kind: p.isAnnualFee ? ("annual_fee" as const) : ("payment" as const),
                    title: p.isAnnualFee
                      ? `کارمزد سالانه «${p.plan.title}»`
                      : `قسط ${toFaDigits(p.seq)} «${p.plan.title}»`,
                    dueDate: p.dueDate,
                    amount: p.amount - p.paidAmount,
                  })),
                  ...bucket.cheques.map((c) => ({
                    id: `c${c.id}`,
                    kind: "cheque" as const,
                    title: `چک ${c.chequeNumber} — بانک ${c.bankName}`,
                    dueDate: c.dueDate,
                    amount: c.amount,
                  })),
                ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
                const sum = rows.reduce((s, r) => s + r.amount, 0);
                return (
                  <TabsContent key={key} value={key} className="mt-4 space-y-0.5">
                    {rows.length === 0 ? (
                      <p className="py-10 text-center text-sm text-muted-foreground">
                        موردی در این بازه نیست. نفس راحت بکشید 🍃
                      </p>
                    ) : (
                      <>
                        {rows.map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.035]"
                          >
                            <span
                              className={cn(
                                "size-2 shrink-0 rounded-full ring-4",
                                feedStyles[r.kind].dot,
                              )}
                            />
                            <span className="min-w-0 flex-1 truncate text-sm">{r.title}</span>
                            <span className="text-xs text-muted-foreground">
                              {formatJDate(r.dueDate)}
                            </span>
                            <span className="min-w-28 text-end text-sm font-bold tabular-fa">
                              {formatMoney(r.amount)}
                            </span>
                          </div>
                        ))}
                        <div className="mt-3 flex items-center justify-between rounded-xl border border-primary/15 bg-primary/[0.06] px-3 py-2.5 text-sm">
                          <span className="font-medium text-foreground/80">جمع</span>
                          <span className="font-black text-primary tabular-fa">{formatMoney(sum)}</span>
                        </div>
                      </>
                    )}
                  </TabsContent>
                );
              })}
            </Tabs>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2.5 text-2xl font-bold">
              <span className="grid size-8 place-items-center rounded-lg bg-violet-400/10 text-violet-300 ring-1 ring-violet-400/20">
                <BellRing className="size-4" />
              </span>
              یادآورها
            </CardTitle>
            <Link
              href="/reminders"
              className="flex items-center gap-0.5 text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              همه
              <ChevronLeft className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-0.5">
            {feed.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                یادآور فعالی ندارید.
              </p>
            ) : (
              feed.slice(0, 8).map((item, i) => (
                <Link
                  key={i}
                  href={item.href}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.035]"
                >
                  <span
                    className={cn(
                      "size-2 shrink-0 rounded-full ring-4",
                      feedStyles[item.kind].dot,
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">
                      {toFaDigits(item.title)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {feedStyles[item.kind].label} · {formatJDate(item.dueDate)}
                    </span>
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0",
                      item.days < 0
                        ? "border-red-400/30 bg-red-400/12 text-red-300"
                        : item.days <= 1
                          ? "border-amber-400/25 bg-amber-400/10 text-amber-300"
                          : "border-white/10 bg-white/[0.04] text-foreground/70",
                    )}
                  >
                    {daysLabel(item.days)}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
