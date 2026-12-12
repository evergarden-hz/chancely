import assert from "node:assert/strict";
import { test } from "node:test";
import { essayPreview, ESSAY_PREVIEW_CHARS, extendPro, isPro, parsePayPayload, payPayload, PRICES, seasonEnd } from "../src/lib/pro";

const now = new Date("2026-12-12T10:00:00Z");
const DAY = 86_400_000;

test("isPro follows pro_until", () => {
  assert.equal(isPro(null), false);
  assert.equal(isPro({ pro_until: null }), false);
  assert.equal(isPro({ pro_until: "2026-12-11T00:00:00Z" }, now), false);
  assert.equal(isPro({ pro_until: "2026-12-13T00:00:00Z" }, now), true);
});

test("season ends on 31 March in Tashkent, at least 60 days ahead", () => {
  assert.equal(seasonEnd(now).toISOString(), "2027-03-31T18:59:59.000Z");
  assert.equal(seasonEnd(new Date("2027-02-15T00:00:00Z")).toISOString(), "2028-03-31T18:59:59.000Z");
  assert.equal(seasonEnd(new Date("2027-09-01T00:00:00Z")).toISOString(), "2028-03-31T18:59:59.000Z");
});

test("a month adds 30 days on top of paid time; a season never shortens it", () => {
  assert.equal(extendPro(null, "month", now).getTime(), now.getTime() + 30 * DAY);
  const later = new Date(now.getTime() + 10 * DAY).toISOString();
  assert.equal(extendPro(later, "month", now).getTime(), now.getTime() + 40 * DAY);
  assert.equal(extendPro(null, "season", now).toISOString(), "2027-03-31T18:59:59.000Z");
  assert.equal(extendPro("2027-06-01T00:00:00.000Z", "season", now).toISOString(), "2027-06-01T00:00:00.000Z");
});

test("invoice payload round-trips and rejects junk", () => {
  const id = "00000000-0000-0000-0000-000000000001";
  assert.deepEqual(parsePayPayload(payPayload("season", id)), { product: "season", userId: id });
  assert.deepEqual(parsePayPayload(payPayload("mock_interview", id)), { product: "mock_interview", userId: id });
  assert.equal(parsePayPayload("pay:year:" + id), null);
  assert.equal(parsePayPayload("x"), null);
  assert.ok(PRICES.season < PRICES.month * 4);
});

test("free readers get a short preview of a winner's essay", () => {
  assert.equal(essayPreview("short text"), "short text");
  const p = essayPreview("word ".repeat(300));
  assert.ok(p.endsWith("…") && p.length <= ESSAY_PREVIEW_CHARS + 1);
});
