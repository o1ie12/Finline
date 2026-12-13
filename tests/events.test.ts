/**
 * User-flow spec, Phase A: the product event allowlist and the cookies.
 * Run: npx tsx --test tests/events.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { EVENTS, SERVER_EVENTS, areaOf, cleanEvent } from "@/lib/events";
import { pickVariant, readAnon, readVariant } from "@/lib/anon";

const read = (f: string) => readFileSync(path.join(path.resolve(__dirname, ".."), f), "utf8");

test("an unknown event is dropped", () => {
  assert.equal(cleanEvent("buy_coins", {}), null);
  assert.equal(cleanEvent(undefined, {}), null);
  assert.equal(cleanEvent("toString", {}), null, "not a prototype name");
});

test("props not listed for the event are dropped; listed ones with the wrong shape too", () => {
  assert.deepEqual(cleanEvent("landing_view", { name: "小明", school: "建中" }), { name: "landing_view", props: {} });
  assert.deepEqual(cleanEvent("hero_click", { target: "game", code: "ABC123" }), { name: "hero_click", props: { target: "game" } });
  assert.deepEqual(cleanEvent("hero_click", { target: "buy" }), { name: "hero_click", props: {} });
  assert.deepEqual(cleanEvent("game_done", { game: "scam", caught: 7, total: 10 }), { name: "game_done", props: { game: "scam", caught: 7, total: 10 } });
  assert.deepEqual(cleanEvent("game_done", { game: "scam", caught: -1, total: 2.5 }), { name: "game_done", props: { game: "scam" } });
  assert.deepEqual(cleanEvent("chapter_open", { key: "xuedai:2" })!.props, { key: "xuedai:2" });
  assert.deepEqual(cleanEvent("chapter_open", { key: "我的名字" })!.props, {});
  assert.deepEqual(cleanEvent("practice_play", { line: "zhapian" })!.props, { line: "zhapian" });
  assert.deepEqual(cleanEvent("practice_play", { line: "nope" })!.props, {});
  assert.deepEqual(cleanEvent("signup_done", { had_guest_life: "yes" })!.props, {});
  assert.deepEqual(cleanEvent("first_choice", "free text")!.props, {});
});

test("every spec event is listed, and none can carry free text", () => {
  const spec = ["landing_view", "hero_click", "courses_link_click", "game_start", "game_done", "game_to_life", "life_start_done", "first_choice", "guest_wall", "signup_done", "chapter_open", "chapter_done", "practice_play", "practice_locked_tap", "home_set", "session_ping"];
  // Landing v2 (spec 2026-12-13, section 9).
  spec.push("landing_v2_view", "hero_walk_progress", "offer_answer", "playtest_enter", "playtest_played", "playtest_exit", "ring_spun", "ring_skip", "card_nick_typed", "signin_click", "guest_start_click");
  assert.deepEqual(Object.keys(EVENTS).sort(), [...spec].sort());
  // a long string never passes any check
  for (const [name, props] of Object.entries(EVENTS)) for (const k of Object.keys(props)) assert.equal(cleanEvent(name, { [k]: "x".repeat(200) })!.props[k], undefined, `${name}.${k}`);
  assert.deepEqual([...SERVER_EVENTS].sort(), ["chapter_done", "chapter_open", "home_set", "signup_done"]);
});

test("session pings count minutes in 人生, 練習 and 課程 only", () => {
  assert.equal(areaOf("/life"), "life");
  assert.equal(areaOf("/life/chapter/xuedai:2"), "life");
  assert.equal(areaOf("/life/start"), null);
  assert.equal(areaOf("/practice"), "practice");
  assert.equal(areaOf("/map"), "courses");
  assert.equal(areaOf("/line/qixin/station/2"), "courses");
  assert.equal(areaOf("/settings"), null);
  assert.equal(areaOf("/"), null);
});

test("cookies: only a well-formed id and variant are read; the split is 50/50", () => {
  assert.equal(readAnon("not-a-uuid"), null);
  assert.equal(readAnon("6F1D0C2A-9B1E-4C1B-8E43-0A2B3C4D5E6F"), "6f1d0c2a-9b1e-4c1b-8e43-0a2b3c4d5e6f");
  assert.equal(readVariant("game"), "game");
  assert.equal(readVariant("GAME"), null);
  let game = 0;
  for (let b = 0; b < 256; b++) if (pickVariant(b) === "game") game++;
  assert.equal(game, 128);
});

test("the route trusts no student id from the body and drops server-only events", () => {
  const route = read("app/api/events/route.ts");
  assert.doesNotMatch(route, /body\??\.student/);
  assert.match(route, /SERVER_EVENTS\.includes\(ev\.name\)/);
  assert.match(route, /EVENTS_PER_ANON/);
  assert.match(read("lib/track.ts"), /navigator\.webdriver/);
  const proxy = read("proxy.ts");
  assert.match(proxy, /matcher: \["\/", "\/try\/:path\*", "\/life\/start", "\/signup"\]/);
  assert.match(proxy, /req\.nextUrl\.pathname === "\/"/, "the variant is assigned on the landing only");
});
