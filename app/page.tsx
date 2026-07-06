import Link from "next/link";
import {
  Banknote,
  Coins,
  Wallet,
  AlertTriangle,
  BellRing,
  CalendarClock,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DotMatrix } from "@/components/dot-matrix";
import { getDashboardData, getReminderFeed, type FeedItem } from "@/lib/data";
import { formatMoney, toFaDigits } from "@/lib/format";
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
  payment: { dot: "bg-primary", label: "قسط" },
  cheque: { dot: "bg-sky-500", label: "چک" },
  annual_fee: { dot: "bg-amber-500", label: "کارمزد سالانه" },
  custom: { dot: "bg-violet-500", label: "یادآور" },
  bounced: { dot: "bg-red-600", label: "چک برگشتی" },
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

  const stats = [
    {
      title: "کل سررسید این ماه",
      value: formatMoney(totalThisMonth),
      sub: formatJMonth(jToday.jy, jToday.jm),
      icon: Wallet,
      accent: "text-primary",
    },
    {
      title: "اقساط این ماه",
      value: formatMoney(totals.installmentsThisMonth),
      sub: `${toFaDigits(totals.installmentsThisMonthCount)} قسط باز`,
      icon: Coins,
      accent: "text-primary",
    },
    {
      title: "چک‌های این ماه",
      value: formatMoney(totals.chequesThisMonth),
      sub: `${toFaDigits(totals.chequesThisMonthCount)} برگ چک`,
      icon: Banknote,
      accent: "text-sky-600",
    },
    {
      title: "معوقات",
      value: formatMoney(totals.overdueAmount),
      sub: `${toFaDigits(totals.overdueCount)} مورد معوق`,
      icon: AlertTriangle,
      accent: totals.overdueCount ? "text-red-600" : "text-muted-foreground",
    },
  ];

  return (
    <div className="space-y-8 pb-20 md:pb-0">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {J_WEEKDAYS[jWeekdayIndex(today)]}، {formatJDate(today)}
          </p>
          <h1 className="text-3xl font-black tracking-tight mt-1">داشبورد</h1>
        </div>
        <Card className="bg-primary text-primary-foreground border-0 shadow-md">
          <CardContent className="flex items-center gap-4 px-5">
            <CalendarClock className="size-8 opacity-80" />
            <div>
              <div className="text-xs opacity-80">نقدینگی لازم تا پایان ماه</div>
              <div className="text-xl font-black tabular-fa">
                {formatMoney(totals.cashNeeded)}
              </div>
            </div>
          </CardContent>
        </Card>
      </header>

      {data.bouncedCheques.length > 0 && (
        <Alert className="border-red-200 bg-red-50 text-red-900">
          <AlertTriangle className="text-red-600" />
          <AlertTitle>چک برگشتی نیاز به پیگیری دارد</AlertTitle>
          <AlertDescription>
            {toFaDigits(data.bouncedCheques.length)} برگ چک برگشتی دارید —{" "}
            <Link href="/cheques" className="underline font-medium">
              مشاهده چک‌ها
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ title, value, sub, icon: Icon, accent }) => (
          <Card key={title}>
            <CardHeader className="flex flex-row items-center justify-between pb-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {title}
              </CardTitle>
              <Icon className={cn("size-5", accent)} />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-black tabular-fa">{value}</div>
              <p className="text-xs text-muted-foreground mt-1">{sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {data.monthBreakdown.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>ترکیب تعهدات {formatJMonth(jToday.jy, jToday.jm)}</CardTitle>
            <span className="text-sm font-black tabular-fa text-muted-foreground">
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
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-accent-foreground" />
              پیشِ رو
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="7">
              <TabsList>
                <TabsTrigger value="7">۷ روز آینده</TabsTrigger>
                <TabsTrigger value="30">۳۰ روز آینده</TabsTrigger>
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
                  <TabsContent key={key} value={key} className="mt-4 space-y-1">
                    {rows.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-6 text-center">
                        موردی در این بازه نیست. نفس راحت بکشید 🍃
                      </p>
                    ) : (
                      <>
                        {rows.map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted/60"
                          >
                            <span
                              className={cn(
                                "size-2.5 rounded-full shrink-0",
                                feedStyles[r.kind].dot,
                              )}
                            />
                            <span className="flex-1 text-sm">{r.title}</span>
                            <span className="text-xs text-muted-foreground">
                              {formatJDate(r.dueDate)}
                            </span>
                            <span className="text-sm font-bold tabular-fa">
                              {formatMoney(r.amount)}
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between border-t pt-3 mt-2 px-3 text-sm font-black">
                          <span>جمع</span>
                          <span className="tabular-fa">{formatMoney(sum)}</span>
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
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-4 text-accent-foreground" />
              یادآورها
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {feed.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                یادآور فعالی ندارید.
              </p>
            ) : (
              feed.slice(0, 8).map((item, i) => (
                <Link
                  key={i}
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted/60"
                >
                  <span
                    className={cn(
                      "size-2.5 rounded-full shrink-0",
                      feedStyles[item.kind].dot,
                    )}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm truncate">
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
                        ? "bg-red-100 text-red-800 border-red-200"
                        : item.days <= 1
                          ? "bg-amber-100 text-amber-800 border-amber-200"
                          : "bg-secondary",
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
