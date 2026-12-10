import assert from "node:assert/strict";
import { test } from "node:test";
import { cardText, deadlineText, publicUrl } from "../src/bot/cards";
import { esc, translator } from "../src/bot/i18n";
import uz from "../messages/uz.json";
import { isoWeek } from "../src/lib/schemas/common";
import type { PublicOpportunity } from "../src/lib/types";

const opp = {
  id: "00000000-0000-0000-0000-000000000001",
  slug: "test",
  type: "olympiad",
  title: { uz: "Olimpiada <A&B>", ru: "Олимпиада <A&B>", en: "Olympiad <A&B>" },
  short_description: { uz: "Qisqa", ru: "Коротко", en: "Short" },
  description: { uz: "Tavsif", ru: "Описание", en: "Description" },
  organizer: "Org",
  country: "US",
  city: null,
  format: "offline",
  subjects: ["physics"],
  tags: [],
  application_deadline: "2027-01-10",
  days_left: 3,
  deadline_state: "closing_soon",
  application_mode: "direct",
  typical_deadline_month: null,
} as unknown as PublicOpportunity;

test("every bot text exists in all three languages", () => {
  for (const l of ["uz", "ru", "en"] as const) {
    const t = translator(l);
    for (const key of Object.keys(uz.bot)) {
      const out = t(`bot.${key}`, { name: "N", brand: "B", n: 1, total: 7, q: "q", count: 2, grade: "g", region: "r", language: "l", on: "true", days: 3, date: "d", score: 80 });
      assert.ok(!out.startsWith("bot."), `${l}: bot.${key}`);
    }
  }
});

test("cards escape HTML and show days left", () => {
  for (const l of ["uz", "ru", "en"] as const) {
    const text = cardText(opp, translator(l), l);
    assert.ok(text.includes("&lt;A&amp;B&gt;"), text);
    assert.ok(!text.includes("<A&B>"));
  }
  assert.match(deadlineText(opp, translator("ru"), "ru"), /осталось 3 дня/);
});

test("only public https links go into buttons", () => {
  assert.equal(publicUrl("http://localhost:3000/uz"), null);
  assert.equal(publicUrl("https://gochance.vercel.app/uz"), "https://gochance.vercel.app/uz");
  assert.equal(esc("<b>"), "&lt;b&gt;");
});

test("ISO week for the digest key", () => {
  assert.equal(isoWeek("2026-12-14"), "2026-W51");
  assert.equal(isoWeek("2027-01-01"), "2026-W53");
  assert.equal(isoWeek("2027-01-04"), "2027-W01");
});
