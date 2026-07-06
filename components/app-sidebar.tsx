"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Coins,
  Banknote,
  BellRing,
  NotebookPen,
} from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "داشبورد", icon: LayoutDashboard },
  { href: "/calendar", label: "تقویم", icon: CalendarDays },
  { href: "/plans", label: "اقساط", icon: Coins },
  { href: "/cheques", label: "چک‌ها", icon: Banknote },
  { href: "/reminders", label: "یادآورها", icon: BellRing },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <>
      {/* desktop sidebar — right side in RTL */}
      <aside className="hidden md:flex w-56 shrink-0 flex-col bg-sidebar text-sidebar-foreground border-l border-sidebar-border sticky top-0 h-screen">
        <div className="px-5 pt-7 pb-6">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-inner">
              <NotebookPen className="size-5" />
            </div>
            <div>
              <div className="text-lg font-black tracking-tight">مانده</div>
              <div className="text-[11px] opacity-70">مانده‌ی هر ماه</div>
            </div>
          </div>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {items.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "hover:bg-sidebar-accent text-sidebar-foreground/85",
                )}
              >
                <Icon className="size-4.5" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto px-5 py-4 text-[11px] leading-5 opacity-60">
          تقویم شمسی · مبالغ به تومان
        </div>
      </aside>

      {/* mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex justify-around border-t bg-sidebar text-sidebar-foreground py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-md px-3 py-1 text-[10px]",
                active
                  ? "text-sidebar-primary font-bold"
                  : "text-sidebar-foreground/70",
              )}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
