import assert from "node:assert/strict";
import { test } from "node:test";
import { contactOf, TeamPostSchema } from "../src/lib/schemas/team";

test("teams: usernames only after acceptance", () => {
  assert.equal(contactOf("pending", "aziz"), null);
  assert.equal(contactOf("declined", "aziz"), null);
  assert.equal(contactOf("accepted", "aziz"), "@aziz");
  assert.equal(contactOf("accepted", null), null);
});

test("teams: post fields", () => {
  const base = { opportunity_slug: "himcm", kind: "need_member", role: "Python", grade: "", city: "", online: true, description: "Need someone who codes models." };
  const p = TeamPostSchema.parse(base);
  assert.equal(p.grade, null);
  assert.equal(p.city, null);
  assert.equal(TeamPostSchema.parse({ ...base, grade: "10" }).grade, 10);
  assert.equal(TeamPostSchema.safeParse({ ...base, description: "short" }).success, false);
});
