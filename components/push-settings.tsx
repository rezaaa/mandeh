"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Bell, BellOff, BellRing, Send, Smartphone } from "lucide-react";
import {
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "@/app/actions/push";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toFaDigits } from "@/lib/jalali";
import { cn } from "@/lib/utils";

type Status =
  | "loading"
  | "unconfigured"
  | "unsupported"
  | "ios-install"
  | "denied"
  | "off"
  | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIosBrowserTab() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

export function PushSettings({
  publicKey,
  sendHour,
}: {
  publicKey: string | null;
  sendHour: number;
}) {
  const [status, setStatus] = useState<Status>("loading");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!publicKey) return setStatus("unconfigured");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setStatus(isIosBrowserTab() ? "ios-install" : "unsupported");
      }
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const sub = await reg.pushManager.getSubscription();
        if (cancelled) return;
        setSubscription(sub);
        if (sub) setStatus("on");
        else setStatus(Notification.permission === "denied" ? "denied" : "off");
      } catch (err) {
        console.error("service worker registration failed", err);
        if (!cancelled) setStatus("unsupported");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  const enable = () =>
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setStatus(permission === "denied" ? "denied" : "off");
          toast.error("اجازهٔ نمایش اعلان داده نشد");
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey!),
          }));
        const res = await savePushSubscription(JSON.parse(JSON.stringify(sub)));
        if (res?.error) {
          await sub.unsubscribe().catch(() => {});
          toast.error(res.error);
          return;
        }
        setSubscription(sub);
        setStatus("on");
        toast.success("اعلان‌های یادآور روی این دستگاه فعال شد");
      } catch (err) {
        console.error(err);
        toast.error("فعال‌سازی اعلان ناموفق بود");
      }
    });

  const disable = () =>
    startTransition(async () => {
      const endpoint = subscription?.endpoint;
      try {
        await subscription?.unsubscribe();
      } catch {}
      if (endpoint) await removePushSubscription(endpoint);
      setSubscription(null);
      setStatus("off");
      toast.success("اعلان‌ها روی این دستگاه غیرفعال شد");
    });

  const test = () =>
    startTransition(async () => {
      if (!subscription) return;
      const res = await sendTestPush(subscription.endpoint);
      if (res?.error) {
        toast.error(res.error);
        if (res.error.includes("منقضی")) {
          setSubscription(null);
          setStatus("off");
        }
      } else toast.success("اعلان آزمایشی ارسال شد");
    });

  const hourLabel = `${toFaDigits(sendHour)}:۰۰`;
  const copy: Record<Status, { title: string; desc: string }> = {
    loading: { title: "اعلان مرورگر", desc: "در حال بررسی وضعیت…" },
    unconfigured: {
      title: "اعلان مرورگر پیکربندی نشده",
      desc: "کلیدهای VAPID روی سرور تنظیم نشده‌اند. راهنما در README.",
    },
    unsupported: {
      title: "این مرورگر از اعلان پشتیبانی نمی‌کند",
      desc: "از Chrome، Edge یا Firefox روی دسکتاپ یا اندروید استفاده کنید.",
    },
    "ios-install": {
      title: "برای آیفون: به صفحهٔ اصلی اضافه کنید",
      desc: "در Safari از منوی اشتراک‌گذاری «Add to Home Screen» را بزنید و از داخل آن اعلان را فعال کنید.",
    },
    denied: {
      title: "اعلان‌ها مسدود شده",
      desc: "در تنظیمات سایت مرورگر، اجازهٔ Notifications را به «Allow» تغییر دهید و صفحه را تازه کنید.",
    },
    off: {
      title: "اعلان مرورگر",
      desc: `هر روز ساعت ${hourLabel} خلاصهٔ معوقات و سررسیدهای نزدیک به همین مرورگر فرستاده می‌شود، حتی اگر سایت باز نباشد.`,
    },
    on: {
      title: "اعلان مرورگر فعال است",
      desc: `هر روز ساعت ${hourLabel} خلاصهٔ معوقات و سررسیدهای امروز، فردا، ۳ و ۷ روز آینده روی این دستگاه می‌آید.`,
    },
  };

  const Icon =
    status === "on" ? BellRing : status === "ios-install" ? Smartphone : status === "denied" ? BellOff : Bell;

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl ring-1",
            status === "on"
              ? "bg-emerald-400/10 text-emerald-300 ring-emerald-400/25"
              : "bg-primary/10 text-primary ring-primary/20",
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold">{copy[status].title}</p>
          <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{copy[status].desc}</p>
        </div>
        <div className="flex items-center gap-2">
          {status === "off" && (
            <Button onClick={enable} disabled={pending}>
              <Bell />
              فعال‌سازی اعلان
            </Button>
          )}
          {status === "on" && (
            <>
              <Button variant="outline" onClick={test} disabled={pending}>
                <Send />
                ارسال آزمایشی
              </Button>
              <Button variant="ghost" onClick={disable} disabled={pending}>
                <BellOff />
                غیرفعال
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
