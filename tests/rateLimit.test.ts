/**
 * Rate limits (pre-pilot Phase 3): the pure half (lib/rateLimitCore.ts), and
 * a source check that every route taking an access code goes through a
 * limit. The atomic counter itself (migration-29) is tested on a throwaway
 * Postgres by supabase/test/run-redesign-migrations.sh.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  COACH_PER_STUDENT,
  LOGIN_FAILS_PER_IP,
  SIGNUPS_PER_IP,
  clientAddress,
  coachGlobal,
  limitKey,
  retryAfterSeconds,
  windowStart,
} from "@/lib/rateLimitCore";

test("the limits the spec asks for", () => {
  assert.deepEqual([LOGIN_FAILS_PER_IP.windowMs, LOGIN_FAILS_PER_IP.max], [15 * 60_000, 30]);
  assert.deepEqual([SIGNUPS_PER_IP.windowMs, SIGNUPS_PER_IP.max], [3_600_000, 5]);
  assert.equal(COACH_PER_STUDENT.max, 20);
});

test("a day window starts at Taiwan midnight (16:00 UTC the day before)", () => {
  const now = Date.parse("2026-12-05T03:00:00Z"); // 11:00 in Taipei
  assert.equal(windowStart(COACH_PER_STUDENT, now).toISOString(), "2026-12-04T16:00:00.000Z");
  const late = Date.parse("2026-12-05T16:30:00Z"); // 00:30 the next day in Taipei
  assert.equal(windowStart(COACH_PER_STUDENT, late).toISOString(), "2026-12-05T16:00:00.000Z");
});

test("a 15-minute window starts on the quarter hour", () => {
  const now = Date.parse("2026-12-05T03:07:30Z");
  assert.equal(windowStart(LOGIN_FAILS_PER_IP, now).toISOString(), "2026-12-05T03:00:00.000Z");
  assert.equal(retryAfterSeconds(LOGIN_FAILS_PER_IP, now), 450);
});

test("a key never holds the address or code it counts", () => {
  const key = limitKey(LOGIN_FAILS_PER_IP, "203.0.113.7");
  assert.match(key, /^login-ip:[0-9a-f]{40}$/);
  assert.ok(!key.includes("203.0.113.7"));
  assert.notEqual(key, limitKey(SIGNUPS_PER_IP, "203.0.113.7"));
  assert.equal(key, limitKey(LOGIN_FAILS_PER_IP, "203.0.113.7"));
});

test("the client address is the first x-forwarded-for entry", () => {
  assert.equal(clientAddress(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })), "203.0.113.7");
  assert.equal(clientAddress(new Headers({ "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(clientAddress(new Headers()), "unknown");
});

test("COACH_DAILY_CAP sets the site-wide coach cap", () => {
  const before = process.env.COACH_DAILY_CAP;
  try {
    delete process.env.COACH_DAILY_CAP;
    assert.equal(coachGlobal().max, 500);
    process.env.COACH_DAILY_CAP = "120";
    assert.equal(coachGlobal().max, 120);
    process.env.COACH_DAILY_CAP = "nonsense";
    assert.equal(coachGlobal().max, 500);
  } finally {
    if (before === undefined) delete process.env.COACH_DAILY_CAP;
    else process.env.COACH_DAILY_CAP = before;
  }
});

const src = (p: string) => readFileSync(p, "utf8");

test("every route that takes an access code is limited", () => {
  // Rebuild Phase 2: the address's limit (and the site's, with the flag) sits behind two
  // helpers in lib/rateLimit.ts; every code path calls both.
  const limiter = src("lib/rateLimit.ts");
  assert.match(limiter, /export async function codeLoginShut[\s\S]*?countOf\(LOGIN_FAILS_PER_IP, address\)/);
  assert.match(limiter, /export async function countWrongCode[\s\S]*?hit\(LOGIN_FAILS_PER_IP, address\)/);
  const session = src("app/api/session/route.ts");
  assert.match(session, /codeLoginShut\(address\)/);
  assert.match(session, /countWrongCode\(address\)/);
  // GET never looks a cookie's code up while code login is shut (a cleared cookie would say "wrong").
  assert.match(session, /cookieCode && !\(await codeLoginShut\(await currentAddress\(\)\)\) && !\(await getStudentByCode\(cookieCode\)\)/);
  const link = src("app/api/auth/google/link-by-code/route.ts");
  assert.match(link, /codeLoginShut\(address\)/);
  assert.match(link, /countWrongCode\(address\)/);
  assert.match(link, /isLimited\(LOGIN_FAILS_PER_CODE/);
  assert.match(link, /hit\(LOGIN_FAILS_PER_CODE/);
  // The code cookie is a code too.
  const sessionLib = src("lib/session.ts");
  assert.match(sessionLib, /countWrongCode\(address\)/);
  assert.match(sessionLib, /if \(await codeLoginShut\(address\)\) return null/);
  // Class codes have their own limit (migration-27).
  for (const p of ["app/api/class/join/route.ts", "app/api/class/life/join/route.ts"]) assert.match(src(p), /refuseIfBlocked/);
  assert.match(src("app/api/signup/route.ts"), /hit\(SIGNUPS_PER_IP/);
});

test("the access code is not returned except at signup", () => {
  const session = src("app/api/session/route.ts");
  assert.ok(!/access_code:\s*student\.access_code/.test(session), "GET/POST /api/session must not return the code");
  assert.match(src("app/api/signup/route.ts"), /access_code: student\.access_code/);
});

test("the coach serves the saved reply and counts model calls against both caps", () => {
  const coach = src("app/api/coach/route.ts");
  assert.match(coach, /getLatestCoachMessage\(run\.id\)/);
  assert.match(coach, /hit\(COACH_PER_STUDENT, student\.id\)/);
  assert.match(coach, /hit\(coachGlobal\(\), "all"\)/);
  assert.match(coach, /if \(!stub\) await addCoachMessage/);
});
