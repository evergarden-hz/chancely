import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Locale } from "./types";

/**
 * Essay helper (v2 stage 8): feedback on a draft, never a rewrite. The text goes to the
 * Claude API for this one answer and is not stored by us (only the rate-limit counter is).
 */

const LANG: Record<Locale, string> = { uz: "Uzbek (Latin script)", ru: "Russian", en: "English" };

const SYSTEM = `You help a high-school student in Uzbekistan improve their own application essay.
Give feedback only. Never write, rewrite or continue the essay, and never offer replacement paragraphs: the essay must stay the student's own work. You may quote at most one short phrase at a time to point at a problem.
Structure your answer as plain text with these headings:
1. Strengths (2–3 points)
2. What to improve (3–5 concrete points, most important first)
3. Fit with the question (only if a question is given)
4. Language (a few typical mistakes, if any)
Be warm, specific and brief (under 350 words). Do not invent facts about the programme.`;

export type ReviewResult = { ok: true; text: string } | { ok: false; error: "disabled" | "tooShort" | "refused" | "failed" };

export const reviewEnabled = () => !!process.env.ANTHROPIC_API_KEY;

export async function reviewEssay(body: string, question: string | null, locale: Locale): Promise<ReviewResult> {
  if (!reviewEnabled()) return { ok: false, error: "disabled" };
  if (body.trim().split(/\s+/).length < 50) return { ok: false, error: "tooShort" };
  try {
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: `${SYSTEM}\nAnswer in ${LANG[locale]}.`,
      messages: [
        {
          role: "user",
          content: `${question ? `Essay question:\n${question.slice(0, 1000)}\n\n` : ""}Essay draft:\n<essay>\n${body.slice(0, 20000)}\n</essay>`,
        },
      ],
    });
    if (res.stop_reason === "refusal") return { ok: false, error: "refused" };
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    return text ? { ok: true, text } : { ok: false, error: "failed" };
  } catch {
    return { ok: false, error: "failed" };
  }
}
