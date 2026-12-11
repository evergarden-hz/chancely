import assert from "node:assert/strict";
import { test } from "node:test";
import { searchOrFilter, searchPlan, stem } from "../src/lib/search";

test("stems long words", () => {
  assert.equal(stem("физика"), "физик");
  assert.equal(stem("олимпиада"), "олимпиа");
  assert.equal(stem("math"), "math");
});

test("subject words match the subject in any language", () => {
  assert.deepEqual(searchPlan("физика")?.subjects, ["physics"]);
  assert.deepEqual(searchPlan("Fizika")?.subjects, ["physics"]);
  assert.ok(searchPlan("math")?.subjects.includes("math"));
});

test("type and goal words match types", () => {
  assert.deepEqual(searchPlan("стипендия")?.types, ["scholarship"]);
  assert.deepEqual(searchPlan("летние школы")?.types, ["summer_program"]);
  assert.deepEqual(searchPlan("olimpiada")?.types, ["olympiad"]);
});

test("names are matched as text; special characters are dropped", () => {
  const plan = searchPlan("Harvard (USA), *%")!;
  assert.equal(plan.pattern, "*harva*usa*");
  assert.deepEqual(plan.subjects, []);
  assert.ok(!/[()%]/.test(searchOrFilter(plan).replace(/subjects\.cs\.\{\w+\}/g, "")));
  assert.equal(searchPlan("  !! "), null);
});
