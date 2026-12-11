import assert from "node:assert/strict";
import { test } from "node:test";
import { datesOnPage, examRemindersDue, requirementSummary, sessionFor, upcomingSessions, type ExamSession } from "../src/lib/exams";
import { RequirementsSchema } from "../src/lib/schemas/requirements";

const s = (exam_date: string, reg: string | null, late: string | null = null, anticipated = false): ExamSession => ({
  id: exam_date, test: "sat", exam_date, registration_deadline: reg, late_deadline: late, anticipated,
});
const sessions = [s("2027-03-06", "2027-02-19", "2027-02-23"), s("2027-05-01", "2027-04-16", "2027-04-20"), s("2027-08-28", null, null, true)];

test("exams: upcoming sessions drop closed registration, keep anticipated", () => {
  assert.deepEqual(upcomingSessions(sessions, "2027-02-22").map((x) => x.id), ["2027-03-06", "2027-05-01", "2027-08-28"]);
  assert.deepEqual(upcomingSessions(sessions, "2027-02-24").map((x) => x.id), ["2027-05-01", "2027-08-28"]);
});

test("exams: the latest session early enough for a deadline (6 weeks before)", () => {
  assert.equal(sessionFor(sessions, "2027-06-12", "2027-01-01")?.id, "2027-05-01");
  assert.equal(sessionFor(sessions, "2027-06-11", "2027-01-01")?.id, "2027-03-06");
  assert.equal(sessionFor(sessions, "2027-04-01", "2027-03-01"), null);
});

test("exams: requirement summary counts applications and takes the highest minimum", () => {
  const req = (tests: unknown) => RequirementsSchema.parse({ tests });
  const apps = [
    { deadline: "2027-01-15", requirements: req([{ any_of: [{ test: "ielts", min: 6.5 }, { test: "toefl", min: 90 }] }]) },
    { deadline: "2027-03-01", requirements: req([{ any_of: [{ test: "ielts", min: 7 }] }, { any_of: [{ test: "sat" }] }]) },
    { deadline: "2026-12-01", requirements: req([{ any_of: [{ test: "ielts", min: 6 }] }]) },
    { deadline: null, requirements: null },
  ];
  const sum = requirementSummary(apps, [{ test: "ielts", score: 6.5 }, { test: "sat", score: 1400 }], "2026-12-11");
  const by = Object.fromEntries(sum.map((n) => [n.test, n]));
  assert.equal(sum[0]!.test, "ielts");
  assert.deepEqual(by.ielts, { test: "ielts", apps: 3, min: 7, deadline: "2027-01-15", best: 6.5, enough: false });
  assert.deepEqual(by.sat, { test: "sat", apps: 1, min: null, deadline: "2027-03-01", best: 1400, enough: true });
  assert.equal(by.toefl!.best, null);
});

test("exams: reminders for registration, late registration and the exam day", () => {
  const plan = { id: "p", test: "sat", session_id: "x", own_date: null, registered: false };
  const one = sessions[0]!;
  assert.deepEqual(examRemindersDue(plan, one, "2027-02-12").map((r) => r.kind), ["exam_reg"]);
  assert.deepEqual(examRemindersDue(plan, one, "2027-02-18").map((r) => r.kind), ["exam_reg"]);
  assert.deepEqual(examRemindersDue(plan, one, "2027-02-22").map((r) => r.kind), ["exam_late"]);
  assert.deepEqual(examRemindersDue({ ...plan, registered: true }, one, "2027-02-18"), []);
  assert.deepEqual(examRemindersDue({ ...plan, registered: true }, one, "2027-03-05").map((r) => r.kind), ["exam_day"]);
  assert.deepEqual(examRemindersDue({ ...plan, session_id: null, own_date: "2027-01-10" }, null, "2027-01-09").map((r) => r.kind), ["exam_day"]);
});

test("exams: page fingerprint is the dates, not the noise", () => {
  const a = `<script>var n=${Math.random()}</script><p>March 6, 2027</p><td>Feb 19,  2027</td><p>2027-05-01</p>`;
  const b = `<script>var n=2</script><div>Feb 19, 2027 and March 6, 2027</div> <i>2027-05-01</i> cookie banner`;
  assert.deepEqual(datesOnPage(a), datesOnPage(b));
  assert.notDeepEqual(datesOnPage(a), datesOnPage(b.replace("March 6", "March 13")));
  assert.deepEqual(datesOnPage("<p>No dates</p>"), ["No dates"]);
});
