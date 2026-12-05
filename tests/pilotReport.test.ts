/**
 * 組隊 Phase 2: the pilot report's math (lib/pilot/report.ts) and a check
 * that the script never reads a personal field.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cameBack,
  cohortWeeks,
  gainPairs,
  median,
  mondayOf,
  parseArgs,
  parseCohorts,
  studentWeeks,
  taipeiDateOf,
  toCsv,
  weeksBetween,
  type ReportInput,
  type TestRow,
} from "@/lib/pilot/report";
import { COLUMNS } from "../scripts/pilot-report";

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const C = "cccccccc-0000-4000-8000-000000000003";

test("cohorts: a header, blank and # lines are fine; a bad line or a student in two cohorts is not", () => {
  assert.deepEqual(parseCohorts(`student_id,cohort\n${A},A\n\n# note\n${B.toUpperCase()}, B\n${A},A\n`), [
    { studentId: A, cohort: "A" },
    { studentId: B, cohort: "B" },
  ]);
  assert.throws(() => parseCohorts(`${A}\n`), /line 1/);
  assert.throws(() => parseCohorts(`王小明,A\n`), /line 1/);
  assert.throws(() => parseCohorts(`${A},A,extra\n`), /line 1/);
  assert.throws(() => parseCohorts(`${A},A\n${A},B\n`), /two cohorts/);
});

test("args: the three required flags, dates in order", () => {
  assert.deepEqual(parseArgs(["--cohorts", "c.csv", "--from", "2027-01-04", "--to", "2027-01-31"]), {
    cohorts: "c.csv",
    from: "2027-01-04",
    to: "2027-01-31",
    group: undefined,
    out: "pilot-reports",
  });
  assert.equal(parseArgs(["--cohorts", "c", "--from", "2027-01-04", "--to", "2027-01-04", "--group", "KPX-482"]).group, "KPX-482");
  assert.throws(() => parseArgs(["--cohorts", "c.csv", "--from", "2027-01-04"]), /usage/);
  assert.throws(() => parseArgs(["--cohorts", "c", "--from", "2027-02-01", "--to", "2027-01-01"]), /from ≤ to/);
});

test("weeks: Mondays, Taipei dates", () => {
  assert.equal(mondayOf("2026-12-06"), "2026-11-30"); // a Sunday
  assert.equal(mondayOf("2026-12-07"), "2026-12-07");
  assert.deepEqual(weeksBetween("2026-12-06", "2026-12-21"), ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"]);
  assert.equal(taipeiDateOf("2026-12-06T15:59:59Z"), "2026-12-06");
  assert.equal(taipeiDateOf("2026-12-06T16:00:00Z"), "2026-12-07");
});

test("came back within 7 days of the week's last active day", () => {
  const w = "2026-12-07";
  assert.equal(cameBack([], w), null);
  assert.equal(cameBack(["2026-12-01"], w), null, "not active this week");
  assert.equal(cameBack(["2026-12-08"], w), false);
  assert.equal(cameBack(["2026-12-08", "2026-12-10"], w), false, "both days are this week; the last one has no return");
  assert.equal(cameBack(["2026-12-10", "2026-12-17"], w), true, "exactly 7 days later");
  assert.equal(cameBack(["2026-12-10", "2026-12-18"], w), false, "8 days later");
  assert.equal(cameBack(["2026-12-13", "2026-12-14"], w), true, "Sunday then Monday");
});

test("median", () => {
  assert.equal(median([]), null);
  assert.equal(median([5]), 5);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

const t = (o: Partial<TestRow>): TestRow => ({
  student_id: A,
  line_slug: "touzi",
  phase: "pre",
  score: 1,
  total: 4,
  bank_version: 2,
  context: "course",
  created_at: "2026-12-08T02:00:00Z",
  ...o,
});

test("learning gain: matched pairs only (student, line, bank version, context), first pre and the first post after it", () => {
  const pairs = gainPairs([
    t({}),
    t({ phase: "post", score: 3, created_at: "2026-12-09T02:00:00Z" }),
    t({ phase: "post", score: 4, created_at: "2026-12-10T02:00:00Z" }), // a later post: not used
    t({ phase: "post", score: 4, bank_version: 3, created_at: "2026-12-09T02:00:00Z" }), // another bank: no pre, no pair
    t({ line_slug: "zhapian", context: "life", score: 2 }),
    t({ line_slug: "zhapian", context: "life", phase: "post", score: 2, created_at: "2026-12-11T02:00:00Z" }),
    t({ line_slug: "zhapian", context: "practice", phase: "post", score: 4, created_at: "2026-12-12T02:00:00Z" }),
    t({ line_slug: "baoxian", phase: "post", score: 4, created_at: "2026-12-01T02:00:00Z" }), // post before pre
    t({ line_slug: "baoxian", score: 0, created_at: "2026-12-02T02:00:00Z" }),
    t({ line_slug: "cunqian", total: 0 }),
    t({ line_slug: "cunqian", total: 0, phase: "post", created_at: "2026-12-09T02:00:00Z" }),
    t({ line_slug: "qixin", context: null, score: 2 }),
    t({ line_slug: "qixin", context: null, phase: "post", score: 1, created_at: "2026-12-09T02:00:00Z" }),
  ]);
  const by = Object.fromEntries(pairs.map((p) => [`${p.lineSlug}|${p.context}`, p]));
  assert.equal(pairs.length, 3);
  assert.equal(by["touzi|course"].gain, 50);
  assert.equal(by["touzi|course"].postDay, "2026-12-09");
  assert.equal(by["zhapian|life"].gain, 0);
  assert.equal(by["qixin|course"].gain, -25, "a missing context is course; a loss stays a loss");
});

const input: ReportInput = {
  cohorts: [
    { studentId: A, cohort: "board" },
    { studentId: B, cohort: "board" },
    { studentId: C, cohort: "plain" },
  ],
  weeks: ["2026-12-07", "2026-12-14"],
  activity: [
    { student_id: A, day: "2026-12-08" },
    { student_id: A, day: "2026-12-12" },
    { student_id: A, day: "2026-12-15" },
    { student_id: B, day: "2026-12-09" },
    { student_id: C, day: "2026-12-16" },
  ],
  events: [
    { student_id: A, kind: "station_clear", week_start: "2026-12-07", counts: true },
    { student_id: A, kind: "station_clear", week_start: "2026-12-07", counts: false },
    { student_id: A, kind: "milestone", week_start: "2026-12-07", counts: false },
    { student_id: B, kind: "station_clear", week_start: "2026-12-14", counts: true },
    { student_id: C, kind: "station_clear", week_start: "2026-11-30", counts: true }, // before the period
  ],
  tests: [t({}), t({ phase: "post", score: 3, created_at: "2026-12-09T02:00:00Z" }), t({ student_id: B, score: 2 }), t({ student_id: B, phase: "post", score: 2, created_at: "2026-12-15T02:00:00Z" })],
  attempts: [
    { student_id: A, total: 4, elapsed_ms: 120_000, created_at: "2026-12-08T03:00:00Z" },
    { student_id: A, total: 2, elapsed_ms: 20_000, created_at: "2026-12-08T04:00:00Z" },
    { student_id: B, total: 3, elapsed_ms: 90_000, created_at: "2026-12-09T03:00:00Z" },
  ],
  firstAnswers: [
    { student_id: A, correct: true, answered_at: "2026-12-08T03:00:00Z" },
    { student_id: A, correct: false, answered_at: "2026-12-08T03:01:00Z" },
    { student_id: A, correct: true, answered_at: "2026-12-08T03:02:00Z" },
    { student_id: A, correct: true, answered_at: "2026-12-08T03:03:00Z" },
  ],
  via: new Map([[A, "line"]]),
};

test("per student per week, and the whole period", () => {
  const rows = studentWeeks(input);
  assert.equal(rows.length, 9, "3 students × (2 weeks + all)");
  const a1 = rows.find((r) => r.student_id === A && r.week === "2026-12-07")!;
  assert.deepEqual(
    [a1.active_days, a1.came_back_7d, a1.clears_counted, a1.clears_total, a1.badges, a1.gain_course_pp, a1.gain_course_n, a1.gain_life_n, a1.median_ms_per_step, a1.first_try_wrong_rate, a1.first_answers_n, a1.via],
    [2, true, 1, 2, 1, 50, 1, 0, 20000, 0.25, 4, "line"],
  );
  const aAll = rows.find((r) => r.student_id === A && r.week === "all")!;
  assert.deepEqual([aAll.active_days, aAll.came_back_7d, aAll.clears_total], [3, null, 2]);
  const c = rows.filter((r) => r.student_id === C);
  assert.equal(c.reduce((s, r) => s + r.clears_total, 0), 0, "a clear before the period is not counted");
  assert.equal(rows.find((r) => r.student_id === B && r.week === "2026-12-07")!.came_back_7d, false);
});

test("per cohort per week: pairs and steps pooled", () => {
  const rows = cohortWeeks(input, studentWeeks(input));
  const b1 = rows.find((r) => r.cohort === "board" && r.week === "2026-12-07")!;
  assert.deepEqual([b1.students, b1.active_students, b1.came_back_rate, b1.active_days_mean, b1.clears_counted, b1.clears_total, b1.badges], [2, 2, 0.5, 1.5, 1, 2, 1]);
  assert.equal(b1.median_ms_per_step, 30000, "medians of 30000, 10000, 30000 per step");
  const b2 = rows.find((r) => r.cohort === "board" && r.week === "2026-12-14")!;
  assert.deepEqual([b2.gain_course_pp, b2.gain_course_n, b2.clears_counted], [0, 1, 1]);
  const all = rows.find((r) => r.cohort === "board" && r.week === "all")!;
  assert.deepEqual([all.gain_course_pp, all.gain_course_n, all.came_back_rate], [25, 2, null]);
  assert.equal(rows.find((r) => r.cohort === "plain" && r.week === "2026-12-14")!.active_students, 1);
});

test("CSV quoting", () => {
  assert.equal(toCsv([{ a: 1, b: 'x,"y"', c: null }]), 'a,b,c\n1,"x,""y""",\n');
  assert.equal(toCsv([]), "");
});

test("the script reads no personal field and never the students table", () => {
  assert.ok(!("students" in COLUMNS));
  const all = Object.values(COLUMNS).join(",");
  for (const f of ["name", "access_code", "school", "grade", "google", "email", "phone", "profile", "nickname"]) {
    assert.ok(!new RegExp(`\\b${f}\\b`).test(all), `${f} is never selected`);
  }
  const src = readFileSync(new URL("../scripts/pilot-report.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /from\("students"\)|select\("\*"\)|select\(\)/);
  assert.match(src, /Delete them when you are done/);
  assert.match(readFileSync(new URL("../.gitignore", import.meta.url), "utf8"), /^\/pilot-reports\/$/m);
});
