/**
 * The user flow restructure (2026-12-06, branch feat/user-flow), Phases B–F.
 * Phase A's events and funnel have their own files.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/userFlow.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FRAUD_CARDS, computeFraud } from "@/lib/sims/fraud";
import { guestGame, readGuestGame, GUEST_GAME_KEY } from "@/lib/tryGame";
import { homeHref, homeLabel } from "@/lib/home";
import { HOME_LABEL } from "@/lib/flags";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

// ---------------------------------------------------------------- Phase B

test("B1: the guest result counts the scams the player answered, and keeps two missed cards, believed scams first", () => {
  const scams = FRAUD_CARDS.filter((c) => c.isScam);
  const real = FRAUD_CARDS.filter((c) => !c.isScam);
  const answers: Record<string, boolean> = {
    [scams[0].id]: true, // caught
    [scams[1].id]: false, // believed
    [scams[2].id]: true, // caught
    [real[0].id]: true, // false alarm
    [real[1].id]: false,
  };
  const g = guestGame(computeFraud(answers), answers, new Date("2026-12-06T08:00:00Z"));
  assert.equal(g.game, "scam");
  assert.equal(g.caught, 2);
  assert.equal(g.total, 3);
  assert.deepEqual(g.missed, [scams[1].id, real[0].id]);
  assert.equal(g.at, "2026-12-06T08:00:00.000Z");
  // nothing answered: every scam card counts, none caught
  const none = guestGame(computeFraud({}), {}, new Date());
  assert.equal(none.caught, 0);
  assert.equal(none.total, scams.length);
  assert.deepEqual(none.missed, []);
});

test("B1: a stored result is read back only when it is well formed", () => {
  const g = guestGame(computeFraud({ [FRAUD_CARDS[0].id]: true }), { [FRAUD_CARDS[0].id]: true }, new Date());
  assert.deepEqual(readGuestGame(JSON.stringify(g)), g);
  assert.equal(readGuestGame(null), null);
  assert.equal(readGuestGame("{"), null);
  assert.equal(readGuestGame(JSON.stringify({ ...g, game: "other" })), null);
  assert.equal(readGuestGame(JSON.stringify({ ...g, caught: 5, total: 2 })), null);
  assert.equal(readGuestGame(JSON.stringify({ ...g, at: "soon" })), null);
  assert.deepEqual(readGuestGame(JSON.stringify({ ...g, missed: ["nope", 3] }))?.missed, []);
  assert.equal(GUEST_GAME_KEY, "fs_guest_game");
});

test("B1: the guest game posts nothing and calls no coach", () => {
  const sim = code("components/sims/FraudSim.tsx");
  assert.match(sim, /if \(result && guest\) return null;/, "the guest result is drawn by /try/scam, so CoachPanel never mounts");
  assert.match(sim, /guest \? \{ guest: scoreGuest \}/);
  const hook = code("components/sims/useSimRun.ts");
  const guestBranch = hook.slice(hook.indexOf("if (guest) {"), hook.indexOf("const res = await fetch"));
  assert.match(guestBranch, /return;/, "the guest branch returns before the fetch");
  const page = code("components/try/ScamTry.tsx");
  assert.doesNotMatch(page, /fetch\(|CoachPanel/);
  assert.match(page, /href="\/life\/start\?from=game"/);
  assert.match(page, /在人生裡，這種訊息會在你 16 歲那年傳到你手機上。/);
  assert.match(page, /track\("game_done"/);
  assert.match(page, /track\("game_to_life"\)/);
  assert.match(code("app/(site)/try/scam/page.tsx"), /title: "60 秒抓詐騙"/);
});

test("B2: the hero test reads fs_v on the server; signed-in visitors see the way home and no test", () => {
  const page = code("app/(site)/page.tsx");
  assert.match(page, /LANDING_SPLIT && !student \? readVariant\(\(await cookies\(\)\)\.get\(VARIANT_COOKIE\)/);
  const landing = code("components/landing/Landing.tsx");
  assert.match(landing, /const game = !signedIn && variant === "game";/);
  assert.match(landing, /先玩一局：60 秒抓詐騙/);
  assert.match(landing, /直接開始你的人生/);
  assert.match(landing, /只想上課？看課程目錄/, "the courses link stays in both versions");
  assert.match(landing, /event="hero_click"/);
  assert.match(landing, /event="courses_link_click"/);
  // 回到課程 for a course-home student
  assert.equal(homeLabel("courses"), "回到課程");
  assert.equal(homeLabel("life"), HOME_LABEL);
  assert.equal(homeHref("courses"), "/map");
});
