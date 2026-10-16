import Link from "next/link";
import { ChevronRight, ChevronLeft, Banknote, Coins, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getMonthItems, type CalendarItem } from "@/lib/data";
import {
  formatMoney,
  formatCompactMoney,
  toFaDigits,
} from "@/lib/format";
import {
  addJMonths,
  formatJMonth,
  jMonthLength,
  jWeekdayIndex,
  jalaliToISO,
  todayISO,
  todayJalali,
  J_WEEKDAYS_SHORT,
  J_WEEKDAYS,
  formatJDate,
} from "@/lib/jalali";
import { ChequeStatusBadge, PaymentStatusBadge } from "@/components/status-badge";
import { paymentDerivedStatus } from "@/lib/data";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function itemDot(item: CalendarItem, today: string): string {
  if (item.kind === "payment") {
    const s = paymentDerivedStatus(item.payment, today);
    if (s === "paid") return "bg-zinc-500";
    if (s === "overdue") return "bg-red-500";
    if (item.payment.isAnnualFee) return "bg-orange-400";
    return "bg-teal-400";
  }
  if (item.kind === "cheque") {
    const c = item.cheque;
    if (c.status === "paid") return "bg-zinc-500";
    if (c.status === "bounced") return "bg-red-500";
    if (c.status === "cancelled") return "bg-muted-foreground/40";
    if (c.dueDate < today) return "bg-red-500";
    return "bg-sky-400";
  }
  return "bg-violet-400";
}

/** chip meta for detailed (desktop) day cells */
function itemChip(
  item: CalendarItem,
  today: string,
): { cls: string; label: string; amount: number | null } {
  if (item.kind === "payment") {
    const p = item.payment;
    const s = paymentDerivedStatus(p, today);
    const label = p.isAnnualFee ? `کارمزد ${p.plan.title}` : p.plan.title;
    const amount = s === "paid" ? p.amount : p.amount - p.paidAmount;
    if (s === "paid")
      return { cls: "border-white/10 bg-white/[0.04] text-foreground/55", label, amount };
    if (s === "overdue")
      return { cls: "border-red-400/30 bg-red-500/12 text-red-200", label, amount };
    if (p.isAnnualFee)
      return { cls: "border-orange-400/25 bg-orange-400/10 text-orange-100", label, amount };
    return { cls: "border-teal-400/25 bg-teal-400/10 text-teal-50", label, amount };
  }
  if (item.kind === "cheque") {
    const c = item.cheque;
    const label = `چک ${toFaDigits(c.bankName)}`;
    if (c.status === "paid")
      return { cls: "border-white/10 bg-white/[0.04] text-foreground/55", label, amount: c.amount };
    if (c.status === "bounced" || (c.dueDate < today && c.status !== "cancelled"))
      return { cls: "border-red-400/30 bg-red-500/12 text-red-200", label, amount: c.amount };
    if (c.status === "cancelled")
      return { cls: "border-border bg-muted text-muted-foreground line-through", label, amount: c.amount };
    return { cls: "border-sky-400/25 bg-sky-400/10 text-sky-50", label, amount: c.amount };
  }
  return {
    cls: "border-violet-400/25 bg-violet-400/10 text-violet-50",
    label: toFaDigits(item.reminder.title),
    amount: null,
  };
}

const legend = [
  { label: "قسط", cls: "bg-teal-400" },
  { label: "چک", cls: "bg-sky-400" },
  { label: "کارمزد سالانه", cls: "bg-orange-400" },
  { label: "معوق / برگشتی", cls: "bg-red-500" },
  { label: "پرداخت‌شده / پاس‌شده", cls: "bg-zinc-500" },
  { label: "یادآور", cls: "bg-violet-400" },
];

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string; d?: string }>;
}) {
  const sp = await searchParams;
  const t = todayJalali();
  const today = todayISO();

  const jy = Number(sp.y) || t.jy;
  const jm = Math.min(12, Math.max(1, Number(sp.m) || t.jm));
  const byDay = await getMonthItems(jy, jm);

  const monthLen = jMonthLength(jy, jm);
  const firstDayISO = jalaliToISO(jy, jm, 1);
  const startOffset = jWeekdayIndex(firstDayISO); // 0 = شنبه

  const selectedDay = sp.d ? Math.min(monthLen, Math.max(1, Number(sp.d))) : null;
  const selectedISO = selectedDay ? jalaliToISO(jy, jm, selectedDay) : null;
  const selectedItems = selectedISO ? (byDay.get(selectedISO) ?? []) : [];

  const prev = addJMonths(jy, jm, -1);
  const next = addJMonths(jy, jm, 1);

  const monthItems = [...byDay.values()].flat();
  const daysWithItems = byDay.size;
  const monthTotal = monthItems.reduce((s, it) => {
    if (it.kind === "payment" && it.payment.status !== "paid")
      return s + (it.payment.amount - it.payment.paidAmount);
    if (
      it.kind === "cheque" &&
      (it.cheque.status === "pending" || it.cheque.status === "deposited")
    )
      return s + it.cheque.amount;
    return s;
  }, 0);
  const selectedOpenTotal = selectedItems.reduce((s, it) => {
    if (it.kind === "payment" && it.payment.status !== "paid")
      return s + (it.payment.amount - it.payment.paidAmount);
    if (
      it.kind === "cheque" &&
      (it.cheque.status === "pending" || it.cheque.status === "deposited")
    )
      return s + it.cheque.amount;
    return s;
  }, 0);

  return (
    <div className="stagger space-y-6">
      <header className="surface-hero flex flex-wrap items-end justify-between gap-4 rounded-3xl px-5 py-6 md:px-7">
        <div>
          <div className="text-xs font-bold text-primary/80">تقویم قسطات</div>
          <h1 className="font-display mt-1 text-5xl font-bold leading-tight">
            {formatJMonth(jy, jm)}
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            باقی‌مانده تعهدات {formatJMonth(jy, jm)}:{" "}
            <span className="font-bold text-primary tabular-fa">
              {formatMoney(monthTotal)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-muted-foreground">
            <span className="font-black text-foreground tabular-fa">
              {toFaDigits(daysWithItems)}
            </span>
            روز دارای تعهد
          </div>
          <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-muted-foreground">
            <span className="font-black text-foreground tabular-fa">
              {toFaDigits(monthItems.length)}
            </span>
            مورد ثبت‌شده
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/20 p-1">
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              render={<Link href={`/calendar?y=${prev.jy}&m=${prev.jm}`} />}
            >
              <ChevronRight />
            </Button>
            <div className="min-w-24 text-center text-sm font-black">
              {formatJMonth(jy, jm)}
            </div>
            <Button
              variant="ghost"
              size="icon"
              nativeButton={false}
              render={<Link href={`/calendar?y=${next.jy}&m=${next.jm}`} />}
            >
              <ChevronLeft />
            </Button>
          </div>
          {(jy !== t.jy || jm !== t.jm) && (
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/calendar" />}
            >
              امروز
            </Button>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="order-1 overflow-hidden border-border/80 bg-card/95 lg:order-2 lg:col-span-2">
          <CardContent className="p-3 md:p-4">
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-black text-muted-foreground mb-2">
              {J_WEEKDAYS_SHORT.map((d, i) => (
                <div
                  key={d}
                  className={cn(
                    "rounded-lg bg-white/[0.03] py-2",
                    i === 6 && "bg-red-500/10 text-red-300",
                  )}
                >
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: startOffset }).map((_, i) => (
                <div key={`e${i}`} className="min-h-16 rounded-xl md:min-h-28" />
              ))}
              {Array.from({ length: monthLen }, (_, i) => {
                const day = i + 1;
                const iso = jalaliToISO(jy, jm, day);
                const items = byDay.get(iso) ?? [];
                const isToday = iso === today;
                const isSelected = day === selectedDay;
                const isFriday = jWeekdayIndex(iso) === 6;
                const dayOpenTotal = items.reduce((s, it) => {
                  if (it.kind === "payment" && it.payment.status !== "paid")
                    return s + (it.payment.amount - it.payment.paidAmount);
                  if (
                    it.kind === "cheque" &&
                    (it.cheque.status === "pending" || it.cheque.status === "deposited")
                  )
                    return s + it.cheque.amount;
                  return s;
                }, 0);
                return (
                  <Link
                    key={day}
                    href={`/calendar?y=${jy}&m=${jm}&d=${day}`}
                    className={cn(
                      "relative flex flex-col rounded-lg border p-1.5 min-h-16 md:min-h-28 md:rounded-xl transition-all",
                      "hover:-translate-y-0.5 hover:border-primary/40 hover:bg-white/[0.06] hover:shadow-[0_14px_30px_-18px_oklch(0_0_0/0.9)]",
                      isToday && "border-primary/70 bg-primary/[0.08] shadow-[inset_0_0_0_1px_var(--primary),0_0_28px_-8px_oklch(0.82_0.125_78/0.5)]",
                      isSelected && "ring-2 ring-primary border-primary bg-white/[0.06]",
                      isFriday && !isSelected && "bg-red-500/[0.04]",
                      !isToday && !isSelected && !isFriday && "border-white/[0.05] bg-white/[0.015]",
                      items.length > 0 &&
                        !isToday &&
                        !isSelected &&
                        "border-white/10 bg-white/[0.04]",
                    )}
                  >
                    <span className="flex items-start justify-between">
                      <span
                        className={cn(
                          "text-sm leading-none",
                          isToday && "font-black text-primary",
                          isSelected && "font-black text-primary",
                          isFriday && "text-red-300",
                        )}
                      >
                        {toFaDigits(day)}
                      </span>
                      {items.length > 0 && (
                        <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-foreground/80 tabular-fa">
                          {toFaDigits(items.length)}
                        </span>
                      )}
                    </span>

                    {/* desktop: detail chips */}
                    {items.length > 0 && (
                      <span className="hidden md:flex flex-col gap-1 mt-1.5 w-full overflow-hidden">
                        {items.slice(0, 3).map((it, j) => {
                          const chip = itemChip(it, today);
                          return (
                            <span
                              key={j}
                              className={cn(
                                "flex items-center justify-between gap-1 rounded-md border px-1.5 py-0.5 text-[10px] leading-tight font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
                                chip.cls,
                              )}
                            >
                              <span className="truncate">{chip.label}</span>
                              {chip.amount != null && (
                                <span className="shrink-0 tabular-fa opacity-80">
                                  {formatCompactMoney(chip.amount)}
                                </span>
                              )}
                            </span>
                          );
                        })}
                        {items.length > 3 && (
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
                            +{toFaDigits(items.length - 3)} مورد دیگر
                          </span>
                        )}
                      </span>
                    )}
                    {dayOpenTotal > 0 && (
                      <span className="mt-auto hidden pt-1 text-[10px] font-black text-primary/85 tabular-fa md:block">
                        {formatCompactMoney(dayOpenTotal)}
                      </span>
                    )}

                    {/* mobile: dots */}
                    {items.length > 0 && (
                      <span className="md:hidden flex flex-wrap justify-center gap-0.5 mt-auto pt-1">
                        {items.slice(0, 4).map((it, j) => (
                          <span
                            key={j}
                            className={cn("size-1.5 rounded-full", itemDot(it, today))}
                          />
                        ))}
                        {items.length > 4 && (
                          <span className="text-[8px] text-muted-foreground leading-none">
                            +{toFaDigits(items.length - 4)}
                          </span>
                        )}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-5 pt-4 border-t">
              {legend.map((l) => (
                <span
                  key={l.label}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <span className={cn("size-2 rounded-full", l.cls)} />
                  {l.label}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="order-2 h-fit border-border/80 bg-card/95 [--card-spacing:--spacing(2)] lg:order-1 lg:sticky lg:top-6">
          <CardHeader className="px-4 pt-3 pb-0">
            <CardTitle className="text-xl font-bold leading-8">
              {selectedISO ? (
                <>
                  {J_WEEKDAYS[jWeekdayIndex(selectedISO)]}،{" "}
                  {formatJDate(selectedISO)}
                </>
              ) : (
                "یک روز را انتخاب کنید"
              )}
            </CardTitle>
            {selectedISO && (
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <div className="text-muted-foreground">تعداد مورد</div>
                  <div className="mt-1 font-black tabular-fa">
                    {toFaDigits(selectedItems.length)}
                  </div>
                </div>
                <div className="rounded-xl border border-primary/20 bg-primary/[0.06] px-3 py-2">
                  <div className="text-muted-foreground">مانده روز</div>
                  <div className="mt-1 font-black text-primary tabular-fa">
                    {formatMoney(selectedOpenTotal)}
                  </div>
                </div>
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-3 px-4 pb-4 pt-3">
            {selectedISO && selectedItems.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">
                هیچ تعهدی در این روز ثبت نشده.
              </p>
            )}
            {!selectedISO && (
              <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-6 text-center">
                <p className="text-sm font-bold text-foreground">روز موردنظر را انتخاب کنید</p>
                <p className="mt-1 text-xs leading-6 text-muted-foreground">
                  اقساط، چک‌ها و یادآورها همین‌جا نمایش داده می‌شوند.
                </p>
              </div>
            )}
            {selectedItems.map((it, i) => {
              if (it.kind === "payment") {
                const p = it.payment;
                return (
                  <Link
                    key={i}
                    href={`/plans/${p.planId}`}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 transition-colors hover:bg-white/[0.06]",
                      paymentDerivedStatus(p, today) === "paid"
                        ? "border-white/10 bg-white/[0.03]"
                        : paymentDerivedStatus(p, today) === "overdue"
                          ? "border-red-400/25 bg-red-500/[0.08]"
                          : p.isAnnualFee
                            ? "border-orange-400/20 bg-orange-400/[0.07]"
                            : "border-teal-400/20 bg-teal-400/[0.07]",
                    )}
                  >
                    <Coins
                      className={cn(
                        "size-4.5 mt-0.5",
                        paymentDerivedStatus(p, today) === "paid"
                          ? "text-zinc-400"
                          : paymentDerivedStatus(p, today) === "overdue"
                            ? "text-red-400"
                            : p.isAnnualFee
                              ? "text-orange-300"
                              : "text-teal-300",
                      )}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate">
                        {p.isAnnualFee
                          ? `کارمزد سالانه «${p.plan.title}»`
                          : `قسط ${toFaDigits(p.seq)} از ${toFaDigits(p.plan.installmentCount)} «${p.plan.title}»`}
                      </span>
                      <span className="block text-xs text-muted-foreground mt-0.5 tabular-fa">
                        {formatMoney(p.amount - p.paidAmount)} باقی‌مانده
                      </span>
                    </span>
                    <PaymentStatusBadge status={paymentDerivedStatus(p, today)} />
                  </Link>
                );
              }
              if (it.kind === "cheque") {
                const c = it.cheque;
                return (
                  <Link
                    key={i}
                    href="/cheques"
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 transition-colors hover:bg-white/[0.06]",
                      c.status === "paid"
                        ? "border-white/10 bg-white/[0.03]"
                        : c.status === "bounced" || (c.dueDate < today && c.status !== "cancelled")
                          ? "border-red-400/25 bg-red-500/[0.08]"
                          : c.status === "cancelled"
                            ? "border-border bg-muted/50"
                            : "border-sky-400/20 bg-sky-400/[0.07]",
                    )}
                  >
                    <Banknote
                      className={cn(
                        "size-4.5 mt-0.5",
                        c.status === "paid"
                          ? "text-zinc-400"
                          : c.status === "bounced" || (c.dueDate < today && c.status !== "cancelled")
                            ? "text-red-400"
                            : c.status === "cancelled"
                              ? "text-muted-foreground"
                              : "text-sky-300",
                      )}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate">
                        چک {toFaDigits(c.chequeNumber)} — بانک {toFaDigits(c.bankName)}
                      </span>
                      <span className="block text-xs text-muted-foreground mt-0.5">
                        در وجه {toFaDigits(c.payee)} · <span className="tabular-fa">{formatMoney(c.amount)}</span>
                      </span>
                    </span>
                    <ChequeStatusBadge status={c.status} />
                  </Link>
                );
              }
              const r = it.reminder;
              return (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-xl border border-violet-400/20 bg-violet-400/[0.07] p-3"
                >
                  <BellRing className="size-4.5 mt-0.5 text-violet-300" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium">
                      {toFaDigits(r.title)}
                    </span>
                    {r.note && (
                      <span className="block text-xs text-muted-foreground mt-0.5">
                        {toFaDigits(r.note)}
                      </span>
                    )}
                  </span>
                  {r.done && <Badge variant="outline">انجام شد</Badge>}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
