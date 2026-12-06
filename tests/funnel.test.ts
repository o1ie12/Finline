/**
 * User-flow spec, Phase A4: the funnel report's math.
 * Run: npx tsx --test tests/funnel.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { funnel, inRange, median, parseFunnelArgs, type FunnelEvent } from "@/lib/funnel";

const ev = (anon: string, name: string, at: string, more: Partial<FunnelEvent> = {}): FunnelEvent => ({ anon_id: anon, student_id: null, name, props: {}, variant: null, created_at: at, ...more });
const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const C = "cccccccc-0000-4000-8000-000000000003";
const S = "55555555-0000-4000-8000-000000000005";

// A: version game, plays, signs up, finishes a chapter, comes back next day (Taipei).
// B: version life, starts a life, hits the guest wall, leaves.
// C: no test (flag off), signs up from the life.
const EVENTS: FunnelEvent[] = [
  ev(A, "landing_view", "2027-01-04T02:00:00Z", { variant: "game" }),
  ev(A, "hero_click", "2027-01-04T02:00:10Z", { variant: "game", props: { target: "game" } }),
  ev(A, "game_start", "2027-01-04T02:00:20Z", { variant: "game" }),
  ev(A, "game_done", "2027-01-04T02:01:30Z", { variant: "game" }),
  ev(A, "life_start_done", "2027-01-04T02:03:00Z", { variant: "game" }),
  ev(A, "first_choice", "2027-01-04T02:03:40Z", { variant: "game" }),
  ev(A, "signup_done", "2027-01-04T02:10:00Z", { variant: "game", student_id: S }),
  // after sign-up, on another device: no variant cookie, only the student id
  ev("dddddddd-0000-4000-8000-000000000004", "chapter_done", "2027-01-04T16:30:00Z", { student_id: S }),
  ev("dddddddd-0000-4000-8000-000000000004", "session_ping", "2027-01-04T16:31:00Z", { student_id: S, props: { area: "life" } }),
  ev("dddddddd-0000-4000-8000-000000000004", "session_ping", "2027-01-04T16:32:00Z", { student_id: S, props: { area: "life" } }),
  ev("dddddddd-0000-4000-8000-000000000004", "session_ping", "2027-01-04T16:33:00Z", { student_id: S, props: { area: "practice" } }),
  ev(B, "landing_view", "2027-01-04T05:00:00Z", { variant: "life" }),
  ev(B, "hero_click", "2027-01-04T05:00:05Z", { variant: "life", props: { target: "life" } }),
  ev(B, "life_start_done", "2027-01-04T05:01:00Z"),
  ev(B, "first_choice", "2027-01-04T05:01:30Z"),
  ev(B, "guest_wall", "2027-01-04T05:06:00Z"),
  ev(B, "session_ping", "2027-01-04T05:02:00Z", { props: { area: "life" } }),
  ev(C, "life_start_done", "2027-01-05T01:00:00Z"),
  ev(C, "signup_done", "2027-01-05T01:05:00Z", { student_id: "66666666-0000-4000-8000-000000000006" }),
];

test("each variant counts its own people at each step", () => {
  const rows = funnel(EVENTS);
  const game = rows.find((r) => r.variant === "game")!;
  const life = rows.find((r) => r.variant === "life")!;
  const none = rows.find((r) => r.variant === "none")!;
  assert.deepEqual(
    [game.people, game.landing_views, game.hero_clicks, game.game_done, game.life_start_done, game.first_choice, game.guest_wall, game.signup_done, game.first_chapter_done],
    [1, 1, 1, 1, 1, 1, 0, 1, 1],
  );
  assert.deepEqual(
    [life.people, life.landing_views, life.hero_clicks, life.game_done, life.life_start_done, life.first_choice, life.guest_wall, life.signup_done, life.first_chapter_done],
    [1, 1, 1, null, 1, 1, 1, 0, 0],
    "game_done is for version game only",
  );
  assert.equal(none.people, 1);
  assert.equal(none.signup_done, 1);
});

test("a student's events on another device count for the person who signed up", () => {
  const game = funnel(EVENTS).find((r) => r.variant === "game")!;
  assert.equal(game.first_chapter_done, 1);
  assert.equal(game.median_minutes_life, 2);
  assert.equal(game.median_minutes_practice, 1);
  assert.equal(game.median_minutes_courses, null);
});

test("coming back is a later Taipei date: 16:30 UTC on the 4th is the 5th in Taipei", () => {
  const rows = funnel(EVENTS);
  assert.equal(rows.find((r) => r.variant === "game")!.came_back, 1);
  assert.equal(rows.find((r) => r.variant === "life")!.came_back, 0, "the same Taipei day");
  // 15:59 UTC is still 23:59 in Taipei: the same day
  const sameDay = [ev(A, "landing_view", "2027-01-04T00:00:00Z", { variant: "life" }), ev(A, "first_choice", "2027-01-04T15:59:00Z")];
  assert.equal(funnel(sameDay).find((r) => r.variant === "life")!.came_back, 0);
});

test("the range is in Taipei dates, inclusive", () => {
  const xs = [ev(A, "x", "2027-01-03T16:00:00Z"), ev(A, "x", "2027-01-03T15:59:59Z"), ev(A, "x", "2027-01-10T15:59:59Z"), ev(A, "x", "2027-01-10T16:00:00Z")];
  assert.equal(inRange(xs, "2027-01-04", "2027-01-10").length, 2);
});

test("median and the arguments", () => {
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.deepEqual(parseFunnelArgs(["--from", "2027-01-04", "--to", "2027-01-10"]), { from: "2027-01-04", to: "2027-01-10", out: "funnel-reports" });
  assert.throws(() => parseFunnelArgs(["--from", "2027-01-10", "--to", "2027-01-04"]));
});
