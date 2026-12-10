import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { botUsername } from "@/lib/site";
import { TmaRoot } from "./TmaRoot";
import "./tma.css";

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
    <html lang="uz" suppressHydrationWarning>
      <head>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body>
        <TmaRoot bot={botUsername()}>{children}</TmaRoot>
      </body>
    </html>
  );
}
