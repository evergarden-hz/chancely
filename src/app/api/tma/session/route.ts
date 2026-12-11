import { z } from "zod";
import { createTmaToken } from "@/lib/auth/tma";
import { verifyInitData } from "@/lib/auth/telegram";
import { matchProfileOf } from "@/lib/profile";
import { allow, clientIp } from "@/lib/rate-limit";
import { clientMessages, meOf } from "@/lib/tma/present";
import { fail, json, readJson } from "@/lib/tma/route";
import { localeFromTelegram, upsertTelegramUser } from "@/lib/users";

export const runtime = "nodejs";

const Body = z.strictObject({ initData: z.string().min(1).max(4096) });

/** Exchange Telegram's signed initData for a short Mini App token (spec §9: the signature is checked on the server). */
export async function POST(req: Request) {
  if (!(await allow(`tma-auth:${await clientIp()}`, 30, 60))) return fail("rate", 429);
  const body = Body.safeParse(await readJson(req, 8000));
  if (!body.success) return fail("invalid", 400);

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return fail("generic", 500);
  const identity = verifyInitData(body.data.initData, token);
  if (!identity) return fail("unauthorized", 401);

  const user = await upsertTelegramUser(identity, localeFromTelegram(identity.language_code ?? undefined));
  return json({
    token: await createTmaToken(user.id),
    me: meOf(user, !!matchProfileOf(user)),
    messages: clientMessages(user.language),
  });
}
