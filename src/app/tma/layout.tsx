import type { Metadata, Viewport } from "next";
import { Literata, Onest } from "next/font/google";
import Script from "next/script";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { botUsername } from "@/lib/site";
import { TmaRoot } from "./TmaRoot";
import "./tma.css";

const onest = Onest({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-onest", display: "swap" });
const literata = Literata({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-literata", display: "swap", weight: ["500", "600", "700"], style: ["normal", "italic"] });

/** Telegram Mini App: its own root layout (no site header/footer, Telegram theme, no locale prefix). */
export const metadata: Metadata = {
  title: BRAND,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function TmaLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={`${onest.variable} ${literata.variable}`} suppressHydrationWarning>
      <head>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body>
        <TmaRoot bot={botUsername()}>{children}</TmaRoot>
      </body>
    </html>
  );
}
