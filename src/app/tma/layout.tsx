import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Oswald } from "next/font/google";
import Script from "next/script";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { botUsername } from "@/lib/site";
import { TmaRoot } from "./TmaRoot";
import "./tma.css";

const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-inter", display: "swap" });
const oswald = Oswald({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-oswald", display: "swap", weight: ["500", "600", "700"] });
const mono = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-jbmono", display: "swap", weight: ["400", "500"] });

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
    <html lang="uz" className={`${inter.variable} ${oswald.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body>
        <TmaRoot bot={botUsername()}>{children}</TmaRoot>
      </body>
    </html>
  );
}
