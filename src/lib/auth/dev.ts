/** Fake login without Telegram: only when explicitly enabled and never in a production build. */
export function devLoginEnabled(): boolean {
  return process.env.ALLOW_DEV_LOGIN === "true" && process.env.NODE_ENV !== "production";
}
