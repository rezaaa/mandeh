import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { BrandMark } from "@/components/brand-mark";
import { isAuthenticated } from "@/lib/auth";
import { getAuthConfig } from "@/lib/auth-session";

export const metadata: Metadata = { title: "ورود | قسطات" };

export default async function LoginPage() {
  if (await isAuthenticated()) redirect("/");

  return (
    <main className="grid min-h-svh place-items-center px-5 py-12">
      <section className="stagger w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark className="size-16 rounded-[1.4rem] text-[1.9rem]" />
          <h1 className="font-display mt-6 text-5xl font-bold leading-tight">قسطات</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            دفتر اقساط، چک‌ها و یادآورها با تقویم شمسی
          </p>
        </div>
        <div className="surface-hero rounded-3xl p-7 sm:p-8">
          <h2 className="mb-6 text-base font-bold">ورود به حساب</h2>
          <LoginForm configured={getAuthConfig() !== null} />
        </div>
        <p className="mt-6 text-center text-[11px] text-muted-foreground/70">
          نشست شما ۱۲ ساعت معتبر می‌ماند
        </p>
      </section>
    </main>
  );
}
