"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Coins,
  Banknote,
  BellRing,
  Gem,
  LogOut,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import { useFormStatus } from "react-dom";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

function LogoutButton({ mobile = false }: { mobile?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "rounded-xl text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring disabled:opacity-50",
        mobile
          ? "flex min-h-12 flex-col items-center justify-center gap-1 px-2 text-[10px] font-medium"
          : "flex w-full items-center gap-3 px-3 py-2.5 text-sm hover:bg-sidebar-accent",
      )}
    >
      <LogOut className={mobile ? "size-5" : "size-4.5"} aria-hidden="true" />
      {pending ? "خروج…" : "خروج"}
    </button>
  );
}

const items = [
  { href: "/", label: "داشبورد", icon: LayoutDashboard },
  { href: "/calendar", label: "تقویم", icon: CalendarDays },
  { href: "/plans", label: "اقساط", icon: Coins },
  { href: "/cheques", label: "چک‌ها", icon: Banknote },
  { href: "/reminders", label: "یادآورها", icon: BellRing },
  { href: "/assets", label: "دارایی‌ها", icon: Gem },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <>
      {/* desktop sidebar — right side in RTL */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-l border-sidebar-border bg-sidebar/85 text-sidebar-foreground backdrop-blur-xl md:flex">
        <div className="px-6 pt-8 pb-8">
          <div className="flex items-center gap-3.5">
            <BrandMark className="size-11 text-[1.25rem]" />
            <div>
              <div className="font-display text-[1.7rem] font-bold leading-none">قسطات</div>
              <div className="mt-1.5 text-[11px] text-sidebar-foreground/55">
                دفتر اقساط و چک‌ها
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 pb-2 text-[11px] font-bold text-sidebar-foreground/35">
          منو
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {items.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-linear-to-l from-primary/14 to-primary/[0.02] text-sidebar-foreground shadow-[inset_0_0_0_1px_oklch(0.82_0.125_78/0.16)]"
                    : "text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                )}
              >
                {active && (
                  <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-primary shadow-[0_0_12px_oklch(0.82_0.125_78/0.8)]" />
                )}
                <Icon
                  className={cn(
                    "size-4.5 transition-colors",
                    active ? "text-primary" : "text-sidebar-foreground/45 group-hover:text-sidebar-foreground/80",
                  )}
                />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3 px-3 py-5">
          <div className="mx-1 rounded-xl border border-sidebar-border bg-sidebar-accent/50 px-3.5 py-3 text-[11px] leading-5 text-sidebar-foreground/55">
            تقویم شمسی
            <span className="mx-1.5 text-primary/70">◆</span>
            مبالغ به تومان
          </div>
          <form action={logout}>
            <LogoutButton />
          </form>
        </div>
      </aside>

      {/* mobile top brand bar */}
      <div className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-sidebar-border bg-sidebar/80 px-4 py-3 backdrop-blur-xl md:hidden">
        <BrandMark className="size-8 rounded-xl text-[0.95rem]" />
        <span className="font-display text-xl font-bold leading-none">قسطات</span>
      </div>

      {/* mobile bottom nav — floating dock */}
      <nav className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-around rounded-2xl border border-sidebar-border bg-sidebar/85 px-1 py-1 text-sidebar-foreground shadow-[0_20px_50px_-12px_oklch(0_0_0/0.8)] backdrop-blur-xl md:hidden">
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-medium transition-colors",
                active
                  ? "bg-primary/12 text-primary"
                  : "text-sidebar-foreground/55",
              )}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}
        <form action={logout} className="flex flex-1 justify-center">
          <LogoutButton mobile />
        </form>
      </nav>
    </>
  );
}
