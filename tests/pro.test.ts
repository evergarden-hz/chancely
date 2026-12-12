import assert from "node:assert/strict";
import { test } from "node:test";
import { extendPro, isPro, parseProPayload, PRO_PRICES, proPayload, seasonEnd } from "../src/lib/pro";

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
  assert.deepEqual(parseProPayload(proPayload("season", id)), { plan: "season", userId: id });
  assert.equal(parseProPayload("pro:year:" + id), null);
  assert.equal(parseProPayload("x"), null);
  assert.ok(PRO_PRICES.season < PRO_PRICES.month * 4);
});
