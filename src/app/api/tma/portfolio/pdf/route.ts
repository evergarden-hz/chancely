import { InputFile } from "grammy";
import { getBot } from "@/bot/bot";
import { BRAND } from "@/lib/brand";
import { db } from "@/lib/db/client";
import { portfolioPdfFor } from "@/lib/pdf/portfolio";
import { allow } from "@/lib/rate-limit";
import { fail, json, withTmaUser } from "@/lib/tma/route";
import { translator } from "@/lib/translator";

export const runtime = "nodejs";

/**
 * Inside Telegram a file download from a WebView is unreliable, so the bot sends the PDF
 * to the user's chat instead. Only to the user's own chat (their Telegram id from the token's user).
 */
export async function POST(req: Request) {
  return withTmaUser(req, async (user) => {
    if (!(await allow(`pdf:${user.id}`, 10, 600))) return fail("rate", 429);
    if (user.telegram_id === null) return fail("invalid", 400);
    const chatId = user.telegram_id;
    const pdf = await portfolioPdfFor(user, user.language);
    try {
      await getBot().api.sendDocument(chatId, new InputFile(new Uint8Array(pdf), "portfolio.pdf"), {
        caption: translator(user.language)("tma.pdfCaption", { brand: BRAND }),
      });
    } catch (e) {
      const code = (e as { error_code?: number }).error_code;
      if (code === 403) await db().from("users").update({ bot_blocked_at: new Date().toISOString() }).eq("id", user.id);
      return json({ error: "send" }, 502);
    }
    return json({ ok: true });
  });
}
