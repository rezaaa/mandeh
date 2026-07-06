import { BellRing, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ReminderForm, ReminderRowActions } from "@/components/reminder-form";
import { getCustomReminders, getReminderFeed, type FeedItem } from "@/lib/data";
import { formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate } from "@/lib/jalali";
import { cn } from "@/lib/utils";
import Link from "next/link";

export const dynamic = "force-dynamic";

const kindMeta: Record<FeedItem["kind"], { label: string; dot: string }> = {
  payment: { label: "قسط", dot: "bg-primary" },
  cheque: { label: "چک", dot: "bg-sky-500" },
  annual_fee: { label: "کارمزد سالانه", dot: "bg-amber-500" },
  custom: { label: "یادآور", dot: "bg-violet-500" },
  bounced: { label: "چک برگشتی", dot: "bg-red-600" },
};

function daysLabel(days: number) {
  if (days < 0) return `${toFaDigits(Math.abs(days))} روز گذشته`;
  if (days === 0) return "امروز";
  if (days === 1) return "فردا";
  return `${toFaDigits(days)} روز دیگر`;
}

export default async function RemindersPage() {
  const [feed, custom] = await Promise.all([
    getReminderFeed(),
    getCustomReminders(),
  ]);

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">یادآورها</h1>
          <p className="text-sm text-muted-foreground mt-1">
            سررسیدهای نزدیک، معوقات و یادآورهای سفارشی
          </p>
        </div>
        <ReminderForm />
      </header>

      <Alert>
        <Info />
        <AlertTitle>یادآور خودکار</AlertTitle>
        <AlertDescription>
          اقساط، چک‌ها و کارمزدهای سالانه از ۷ روز قبل از سررسید (و در بازه‌های
          ۱، ۳ و ۷ روز) این‌جا و در داشبورد نمایش داده می‌شوند. موارد معوق و
          چک‌های برگشتی تا زمان تعیین تکلیف باقی می‌مانند.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-4" />
              سررسیدهای فعال
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {feed.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                فعلاً همه‌چیز آرام است ✨
              </p>
            ) : (
              feed.map((item, i) => (
                <Link
                  key={i}
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/60"
                >
                  <span
                    className={cn(
                      "size-2.5 rounded-full shrink-0",
                      kindMeta[item.kind].dot,
                    )}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm truncate">
                      {toFaDigits(item.title)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {kindMeta[item.kind].label} · {formatJDate(item.dueDate)}
                      {item.amount != null && (
                        <> · <span className="tabular-fa">{formatMoney(item.amount)}</span></>
                      )}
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
                          : item.days <= 3
                            ? "bg-secondary"
                            : "bg-muted text-muted-foreground",
                    )}
                  >
                    {daysLabel(item.days)}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>یادآورهای سفارشی</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {custom.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                یادآور سفارشی ندارید.
              </p>
            ) : (
              custom.map((r) => (
                <div
                  key={r.id}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 border",
                    r.done && "opacity-50",
                  )}
                >
                  <span className="flex-1 min-w-0">
                    <span
                      className={cn(
                        "block text-sm font-medium",
                        r.done && "line-through",
                      )}
                    >
                      {toFaDigits(r.title)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatJDate(r.dueDate)}
                      {r.note && <> · {toFaDigits(r.note)}</>}
                    </span>
                  </span>
                  <ReminderRowActions id={r.id} done={r.done} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
