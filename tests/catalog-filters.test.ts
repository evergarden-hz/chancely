import assert from "node:assert/strict";
import { test } from "node:test";
import { activeCount, activeValues, clearFilters, filtersToParams, parseFilters, removeValue, toggleValue } from "../src/lib/catalog-filters";

test("parses comma lists and repeated params, dropping unknown values", () => {
  const f = parseFilters({ type: "olympiad,bogus,scholarship", subject: ["math", "physics,math"], country: "US,usa,DE", format: "online" });
  assert.deepEqual(f.type, ["olympiad", "scholarship"]);
  assert.deepEqual(f.subject, ["math", "physics"]);
  assert.deepEqual(f.country, ["US", "DE"]);
  assert.deepEqual(f.format, ["online"]);
});

test("single filters keep only allowed values", () => {
  assert.deepEqual(parseFilters({ grade: "13", budget: "cheap", deadline: "month", sort: "match" }), { deadline: "month", sort: "match" });
  assert.equal(parseFilters({ grade: "9" }).grade, 9);
  assert.deepEqual(parseFilters({ type: ",," }), {});
});

test("round-trips through URL params in a stable order", () => {
  const f = parseFilters({ sort: "deadline", subject: "math,physics", q: " ielts ", type: "olympiad", grade: "10" });
  const p = filtersToParams(f).toString();
  assert.equal(p, "q=ielts&type=olympiad&subject=math%2Cphysics&grade=10&sort=deadline");
  assert.deepEqual(parseFilters(Object.fromEntries(new URLSearchParams(p))), f);
});

test("toggle, remove, count and clear", () => {
  let f = toggleValue({}, "type", "olympiad");
  f = toggleValue(f, "type", "scholarship");
  f = toggleValue(f, "budget", "free");
  f = toggleValue(f, "grade", "9");
  assert.deepEqual(f, { type: ["olympiad", "scholarship"], budget: "free", grade: 9 });
  assert.equal(activeCount(f), 4);
  assert.deepEqual(activeValues(f)[0], { key: "type", value: "olympiad" });
  f = toggleValue(f, "type", "olympiad");
  f = toggleValue(f, "budget", "free");
  assert.deepEqual(f, { type: ["scholarship"], grade: 9 });
  f = removeValue(f, "type", "scholarship");
  assert.equal(f.type, undefined);
  assert.equal(removeValue(f, "subject", "math"), f);
  assert.deepEqual(clearFilters({ q: "x", sort: "match", grade: 9, type: ["olympiad"] }), { q: "x", sort: "match" });
});
