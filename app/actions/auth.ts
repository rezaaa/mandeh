"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSessionToken,
  credentialsMatch,
  getAuthConfig,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth-session";

// A small, account-wide throttle per server process. No untrusted IP headers.
const loginAttempts = { failures: 0, resetAt: 0 };

export async function login(_previousState: { error: string }, formData: FormData) {
  const config = getAuthConfig();
  if (!config) {
    return { error: "ورود هنوز پیکربندی نشده است. با مدیر برنامه تماس بگیرید." };
  }

  const now = Date.now();
  if (now >= loginAttempts.resetAt) {
    loginAttempts.failures = 0;
    loginAttempts.resetAt = now + 60_000;
  }
  if (loginAttempts.failures >= 10) {
    return { error: "تعداد تلاش‌های ورود زیاد است. یک دقیقه دیگر دوباره تلاش کنید." };
  }

  if (!credentialsMatch(formData.get("username"), formData.get("password"), config)) {
    loginAttempts.failures += 1;
    return { error: "نام کاربری یا رمز عبور نادرست است." };
  }

  const token = await createSessionToken(config);
  loginAttempts.failures = 0;
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  redirect("/");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}
