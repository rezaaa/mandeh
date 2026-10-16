"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(login, { error: "" });
  const error = configured
    ? state.error
    : "ورود هنوز پیکربندی نشده است. با مدیر برنامه تماس بگیرید.";

  return (
    <form action={action} className="space-y-5" aria-describedby={error ? "login-error" : undefined}>
      <div className="space-y-2">
        <Label htmlFor="username">نام کاربری</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          maxLength={256}
          required
          disabled={pending || !configured}
          className="h-11"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">رمز عبور</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          dir="ltr"
          maxLength={1024}
          required
          disabled={pending || !configured}
          className="h-11"
        />
      </div>
      {error ? (
        <p id="login-error" role="alert" className="text-sm leading-6 text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending || !configured} className="h-11 w-full font-bold shadow-[0_12px_30px_-14px_oklch(0.82_0.125_78/0.7)]">
        {pending ? "در حال ورود…" : "ورود به قسطات"}
      </Button>
    </form>
  );
}
