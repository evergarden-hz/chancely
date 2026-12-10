import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time comparison of two secrets (hashed first so lengths never leak). */
export function secretEquals(given: string | null | undefined, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export function isCronRequest(req: Request): boolean {
  const h = req.headers.get("authorization") ?? "";
  return secretEquals(h.startsWith("Bearer ") ? h.slice(7) : null, process.env.CRON_SECRET);
}
