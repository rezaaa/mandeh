import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const vazirmatn = localFont({
  src: "./fonts/Vazirmatn[wght].ttf",
  variable: "--font-vazirmatn",
  weight: "100 900",
  display: "swap",
});

const markazi = localFont({
  src: "./fonts/MarkaziText[wght].ttf",
  variable: "--font-markazi",
  weight: "400 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "قسطات",
  description: "مدیریت اقساط، چک‌ها و یادآورها با تقویم شمسی",
};

export const viewport: Viewport = {
  themeColor: "#0b1218",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`dark ${vazirmatn.variable} ${markazi.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full" suppressHydrationWarning>
        {children}
        <Toaster theme="dark" richColors position="bottom-left" dir="rtl" />
      </body>
    </html>
  );
}
