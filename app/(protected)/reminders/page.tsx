import { BellRing, Info, NotebookPen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ReminderForm, ReminderRowActions } from "@/components/reminder-form";
import { PushSettings } from "@/components/push-settings";
import { getCustomReminders, getReminderFeed, type FeedItem } from "@/lib/data";
import { getPushConfig, getPushHour } from "@/lib/push";
import { formatMoney, toFaDigits } from "@/lib/format";
import { formatJDate } from "@/lib/jalali";
import { cn } from "@/lib/utils";
import Link from "next/link";

export const dynamic = "force-dynamic";

const kindMeta: Record<FeedItem["kind"], { label: string; dot: string }> = {
  payment: { label: "قسط", dot: "bg-teal-400 ring-teal-400/15" },
  cheque: { label: "چک", dot: "bg-sky-400 ring-sky-400/15" },
  annual_fee: { label: "کارمزد سالانه", dot: "bg-orange-400 ring-orange-400/15" },
  custom: { label: "یادآور", dot: "bg-violet-400 ring-violet-400/15" },
  bounced: { label: "چک برگشتی", dot: "bg-red-500 ring-red-500/20" },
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
    <div className="stagger space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-bold leading-tight">یادآورها</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            سررسیدهای نزدیک، معوقات و یادآورهای سفارشی
          </p>
        </div>
        <ReminderForm />
      </header>

      <Alert className="rounded-2xl border-teal-400/20 bg-teal-400/[0.06] px-4 py-3.5">
        <Info className="text-teal-300" />
        <AlertTitle className="font-bold text-teal-50">یادآور خودکار</AlertTitle>
        <AlertDescription className="leading-7">
          اقساط، چک‌ها و کارمزدهای سالانه از ۷ روز قبل از سررسید (و در بازه‌های
          ۱، ۳ و ۷ روز) این‌جا و در داشبورد نمایش داده می‌شوند. موارد معوق و
          چک‌های برگشتی تا زمان تعیین تکلیف باقی می‌مانند.
        </AlertDescription>
      </Alert>

      <PushSettings publicKey={getPushConfig()?.publicKey ?? null} sendHour={getPushHour()} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-2xl font-bold">
              <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                <BellRing className="size-4" />
              </span>
              سررسیدهای فعال
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-0.5">
            {feed.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                فعلاً همه‌چیز آرام است ✨
              </p>
            ) : (
              feed.map((item, i) => (
                <Link
                  key={i}
                  href={item.href}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.035]"
                >
                  <span
                    className={cn(
                      "size-2 shrink-0 rounded-full ring-4",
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
                        ? "border-red-400/30 bg-red-400/12 text-red-300"
                        : item.days <= 1
                          ? "border-amber-400/25 bg-amber-400/10 text-amber-300"
                          : item.days <= 3
                            ? "border-white/10 bg-white/[0.06] text-foreground/80"
                            : "border-transparent bg-muted text-muted-foreground",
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
            <CardTitle className="flex items-center gap-2.5 text-2xl font-bold">
              <span className="grid size-8 place-items-center rounded-lg bg-violet-400/10 text-violet-300 ring-1 ring-violet-400/20">
                <NotebookPen className="size-4" />
              </span>
              یادآورهای سفارشی
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {custom.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                یادآور سفارشی ندارید.
              </p>
            ) : (
              custom.map((r) => (
                <div
                  key={r.id}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5",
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
