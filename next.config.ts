import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Type checking runs separately (`npm run typecheck`, TypeScript 7 native compiler).
  typescript: { ignoreBuildErrors: true },
  serverExternalPackages: ["@react-pdf/renderer"],
  poweredByHeader: false,
  // Fonts for the portfolio PDF are read from disk at runtime.
  outputFileTracingIncludes: {
    "/api/portfolio/pdf": ["./assets/fonts/**"],
    "/api/tma/portfolio/pdf": ["./assets/fonts/**"],
    // The Chrome extension is zipped on request from extension/.
    "/api/extension/download": ["./extension/**"],
    // The bot avatar is uploaded from disk by the setup cron.
    "/api/cron/bot-setup": ["./assets/bot-avatar.jpg"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // The Mini App (/tma) is shown inside Telegram's iframe; everything else must not be framed.
        source: "/((?!tma).*)",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        // Telegram's mobile and desktop apps open it in a WebView (not a frame); only Telegram Web frames it.
        source: "/tma/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org" }],
      },
      {
        source: "/tma",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org" }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
