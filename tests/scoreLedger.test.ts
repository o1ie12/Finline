/**
 * 組隊 Phase 1: the score ledger's rules (lib/ledger/rules.ts) and source
 * checks on where it is written. The SQL half (the daily cap under parallel
 * submits, one row per attempt, a 徽章 once, resets kept, cascades, the
 * backfill) is tested on a throwaway Postgres by
 * supabase/test/run-redesign-migrations.sh.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import {
  BADGES,
  DAILY_COUNTED_CLEARS,
  MIN_MS_PER_STEP,
  RESET_COOLDOWN_DAYS,
  allLinesDone,
  bestEffort,
  cleanFirstTry,
  clearRefusal,
  gainedBadges,
  mintOpenToken,
  readOpenToken,
  resetBlockedUntil,
  stationRef,
  taipeiDateLabel,
  taipeiDay,
  taipeiWeekStart,
  type ClearFacts,
} from "@/lib/ledger/rules";
import { LINE_SLUGS } from "@/lib/lines";
import { MILESTONES } from "@/lib/lifeGame/story";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const ok: ClearFacts = {
  signedIn: true,
  guest: false,
  placement: "station",
  stationId: 7,
  total: 3,
  passed: true,
  cleanFirstTry: true,
  attempt: 1,
  elapsedMs: 3 * MIN_MS_PER_STEP,
  scoredSteps: 3,
};

test("v1 constants are the spec's", () => {
  assert.equal(MIN_MS_PER_STEP, 20_000);
  assert.equal(DAILY_COUNTED_CLEARS, 3);
  assert.equal(RESET_COOLDOWN_DAYS, 7);
});

test("a clean first-try pass on a station is a clear", () => {
  assert.equal(clearRefusal(ok), null);
  assert.equal(stationRef(7), "station:7");
});

test("guests never clear: not signed in, guest: true, or GuestSync after sign-up", () => {
  assert.equal(clearRefusal({ ...ok, signedIn: false }), "guest");
  assert.equal(clearRefusal({ ...ok, guest: true }), "guest");
});

test("total 0 never counts, even though scoreTask passes it", () => {
  assert.equal(clearRefusal({ ...ok, total: 0, scoredSteps: 0 }), "nothing_scored");
});

test("a second-try pass is not a clear; a fail is not a clear", () => {
  assert.equal(clearRefusal({ ...ok, attempt: 2 }), "not_first_attempt");
  assert.equal(clearRefusal({ ...ok, passed: false }), "not_passed");
});

test("加碼任務 and the terminal never count", () => {
  assert.equal(clearRefusal({ ...ok, placement: "library", stationId: null }), "not_station");
  assert.equal(clearRefusal({ ...ok, placement: "terminal", stationId: null }), "not_station");
});

test("the time floor is 20 s per scored step; no token, no clear", () => {
  assert.equal(clearRefusal({ ...ok, elapsedMs: 3 * MIN_MS_PER_STEP - 1 }), "too_fast");
  assert.equal(clearRefusal({ ...ok, elapsedMs: 3 * MIN_MS_PER_STEP }), null);
  assert.equal(clearRefusal({ ...ok, elapsedMs: null }), "no_time");
});

test("two tabs: a wrong first answer at check makes the attempt unclean, whatever is submitted", () => {
  const submitted = [
    { stepId: "a", credit: 1 },
    { stepId: "b", credit: 1 },
  ];
  assert.equal(cleanFirstTry(submitted, new Map([["a", false]])), false);
  assert.equal(cleanFirstTry(submitted, new Map([["a", true]])), true);
  // A step never checked uses the submitted answer.
  assert.equal(cleanFirstTry(submitted, new Map()), true);
  assert.equal(cleanFirstTry([{ stepId: "a", credit: 0.9 }], new Map()), false);
  // A right first answer is kept even if a later check is not what counts.
  assert.equal(cleanFirstTry([{ stepId: "a", credit: 0 }], new Map([["a", true]])), true);
  assert.equal(cleanFirstTry([], new Map()), false);
});

test("Taipei day and week: midnight and the Sunday-to-Monday boundary", () => {
  // 2026-12-06 is a Sunday in Taipei until 16:00 UTC.
  assert.equal(taipeiDay(new Date("2026-12-06T15:59:59Z")), "2026-12-06");
  assert.equal(taipeiDay(new Date("2026-12-06T16:00:00Z")), "2026-12-07");
  assert.equal(taipeiWeekStart(new Date("2026-12-06T15:59:59Z")), "2026-11-30");
  assert.equal(taipeiWeekStart(new Date("2026-12-06T16:00:00Z")), "2026-12-07");
  // Monday 00:00 to Sunday 23:59 Taipei is one week.
  assert.equal(taipeiWeekStart(new Date("2026-12-13T15:59:59Z")), "2026-12-07");
  assert.equal(taipeiWeekStart(new Date("2026-12-09T03:00:00Z")), "2026-12-07");
  // Across a month and a year.
  assert.equal(taipeiWeekStart(new Date("2027-01-01T04:00:00Z")), "2026-12-28");
  for (let d = 0; d < 21; d++) {
    const at = new Date(Date.UTC(2026, 11, 1, 5) + d * 86_400_000);
    assert.equal(new Date(`${taipeiWeekStart(at)}T00:00:00Z`).getUTCDay(), 1, `week of ${at.toISOString()} starts on a Monday`);
  }
});

test("the opened-at token: only this student and task, never forged or from the future", () => {
  const secret = "s3cret";
  const t = mintOpenToken(secret, "stu-1", "touzi.crash.v1", 1_765_000_000_000);
  assert.equal(readOpenToken(secret, t, "stu-1", "touzi.crash.v1", 1_765_000_060_000), 1_765_000_000_000);
  assert.equal(readOpenToken(secret, t, "stu-2", "touzi.crash.v1", 1_765_000_060_000), null, "another student");
  assert.equal(readOpenToken(secret, t, "stu-1", "touzi.ready.v1", 1_765_000_060_000), null, "another task");
  assert.equal(readOpenToken("other", t, "stu-1", "touzi.crash.v1", 1_765_000_060_000), null, "another secret");
  const [, sig] = t.split(".");
  assert.equal(readOpenToken(secret, `1764000000000.${sig}`, "stu-1", "touzi.crash.v1", 1_765_000_060_000), null, "an earlier time with the old signature");
  assert.equal(readOpenToken(secret, t, "stu-1", "touzi.crash.v1", 1_764_999_999_999), null, "from the future");
  for (const bad of [undefined, null, 5, "", "abc", `${"9".repeat(90)}`]) assert.equal(readOpenToken(secret, bad, "stu-1", "touzi.crash.v1", 1_765_000_060_000), null);
});

test("v1 徽章: six, the life ones keyed by the milestone they come from", () => {
  assert.deepEqual(BADGES.map((b) => [b.label, b.rarity]), [
    ["不上鉤", "common"],
    ["開始定期定額", "common"],
    ["三個月的底氣", "uncommon"],
    ["零卡債", "uncommon"],
    ["高中篇畢業", "uncommon"],
    ["錢途全通", "legendary"],
  ]);
  for (const b of BADGES.filter((x) => x.id !== "allLines")) assert.ok(b.id in MILESTONES, `${b.id} is a milestone`);
  assert.ok(!BADGES.some((b) => b.id === "firstPay" || b.id === "saverYear"));
});

test("a save's diff: one 徽章 per new milestone; firstPay and repeats give none", () => {
  assert.deepEqual(gainedBadges([], ["firstPay"]), []);
  assert.deepEqual(gainedBadges(["firstPay"], ["firstPay", "scamRefused"]), ["scamRefused"]);
  assert.deepEqual(gainedBadges(["ef3"], ["ef3"]), []);
  assert.deepEqual(gainedBadges(undefined, ["dca", "dca", "debtFree"]), ["dca", "debtFree"]);
  // A new life after a reset reaches ef3 again: the diff names it, and the
  // ledger's unique key makes the second write a no-op (SQL harness).
  assert.deepEqual(gainedBadges([], ["ef3"]), ["ef3"]);
  // Losing milestones (a reset) earns nothing and takes nothing away.
  assert.deepEqual(gainedBadges(["ef3", "dca"], []), []);
  assert.deepEqual(gainedBadges([], ["allLines", "saverYear"]), []);
});

test("錢途全通 needs every course line", () => {
  assert.equal(LINE_SLUGS.length, 12);
  assert.equal(allLinesDone(LINE_SLUGS, LINE_SLUGS), true);
  assert.equal(allLinesDone(LINE_SLUGS.slice(1), LINE_SLUGS), false);
  assert.equal(allLinesDone([], []), false);
});

test("reset: one per 7 days, with the date it opens again", () => {
  const now = new Date("2026-12-05T04:00:00Z");
  assert.equal(resetBlockedUntil(null, now), null);
  const last = new Date("2026-12-01T04:00:00Z");
  const until = resetBlockedUntil(last, now)!;
  assert.equal(until.toISOString(), "2026-12-08T04:00:00.000Z");
  assert.equal(taipeiDateLabel(until), "12 月 8 日");
  assert.equal(resetBlockedUntil(new Date("2026-11-28T03:59:59Z"), now), null);
});

test("a ledger failure resolves to undefined and is logged, never thrown", async () => {
  const logs: string[] = [];
  const got = await bestEffort(Promise.reject(new Error("db down")), "station clear", (m) => logs.push(m));
  assert.equal(got, undefined);
  assert.deepEqual(logs, ["[ledger] station clear failed: db down"]);
  assert.equal(await bestEffort(Promise.resolve(true), "x"), true);
});

test("the check keeps the first answer before it returns the key", () => {
  const s = src("lib/tasks/check.ts");
  const keep = s.indexOf("await keepFirstAnswer(");
  const ret = s.indexOf("return { detail: { ...s, credit }, key: step }");
  assert.ok(keep > 0 && keep < ret);
  assert.match(s, /student && attempt === 1 && s\.scored/);
});

test("submit: a guest claim never cleans or clears; the ledger write is after the row", () => {
  const s = src("lib/tasks/submit.ts");
  assert.match(s, /const clean = !claimsGuest && attempt === 1 && cleanFirstTry/);
  assert.match(s, /guest: claimsGuest/);
  assert.match(s, /attempt: stored\.attempt/);
  assert.ok(s.indexOf("noteStationClear(student.id") > s.indexOf("const stored = await inserted"));
});

test("chapterStep: the skill point is for answering the post questions, not for beating pre", () => {
  const s = src("lib/lifeGame/lifeServer.ts");
  assert.doesNotMatch(s, /scored\.score > prev\.pre/);
  assert.match(s, /story\.skills\[def\.skill\] \+= 1;/);
});

test("every solo-life save goes through persist (or reset / the readiness note), so no 徽章 path is missed", () => {
  const allowed = new Set([
    "lib/db.ts",
    "lib/lifeGame/server.ts", // persist() and resetSolo()
    "lib/lifeGame/readinessReveal.ts", // changes readiness.named only
    "lib/lifeGame/class.ts", // team saves
    "lib/lifeGame/classServer.ts",
  ]);
  const root = new URL("..", import.meta.url).pathname;
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(name) && readFileSync(p, "utf8").includes("updateLifeSave(")) found.push(path.relative(root, p));
    }
  };
  walk(path.join(root, "lib"));
  walk(path.join(root, "app"));
  for (const f of found) assert.ok(allowed.has(f), `${f} saves a life without persist()`);
  assert.match(src("lib/lifeGame/server.ts"), /gainedBadges\(milestonesOf\(save\.state\), state\.story\?\.milestones\)/);
  assert.match(src("lib/lifeGame/server.ts"), /save\.class_team_id === null/);
});

test("story.ts stays pure: no ledger in it", () => {
  const s = src("lib/lifeGame/story.ts");
  assert.doesNotMatch(s, /ledger|@\/lib\/db/);
});
