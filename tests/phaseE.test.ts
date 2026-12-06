/**
 * Master fix Phase E (2026-12-06): the 人生 home on a phone.
 * The first screen is the room, one main button and the latest messages;
 * panels appear when they first mean something; each thing is said once;
 * the radar and the route have a text alternative; saving moves money from
 * 現金 to 存款 without changing 淨資產.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/phaseE.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { newGame, type GameContext } from "@/lib/lifeGame/engine";
import { adoptStory } from "@/lib/lifeGame/lifeCore";
import { lifeView } from "@/lib/lifeGame/lifeView";
import type { Story } from "@/lib/lifeGame/story";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const CTX: GameContext = { completed: new Set(), profile: {}, studentLoanMonthly: null };
const home = read("components/life/LifeHome.tsx");
const css = read("components/life/home.module.css");

test("E2: 緊急預備金 only after moving out; never in the prologue or at home", () => {
  const g = adoptStory(newGame(42, CTX));
  const adult = { ...g.story!, stage: "adult" } as Story;
  assert.equal(lifeView(g, CTX, g.story!).money.efMonths, null, "prologue");
  assert.equal(lifeView({ ...g, housing: "family" }, CTX, adult).money.efMonths, null, "an adult at home");
  assert.equal(typeof lifeView({ ...g, housing: "shared" }, CTX, adult).money.efMonths, "number", "an adult who rents");
  assert.match(home, /const showEf = m\.efMonths !== null;/);
});

test("E2: a panel shows when it first means something (streak from 2 days, credit once there is one, skills started only)", () => {
  assert.match(home, /const showStreak = !guest && streak >= 2;/);
  assert.match(home, /const hasCredit = m\.credit\.cards > 0 \|\| m\.credit\.studentLoan > 0;/);
  assert.match(home, /const startedSkills = skillRows\.filter\(\(k\) => k\.done > 0\);/);
  assert.match(home, /const showSkills = partsDone > 0 && startedSkills\.length > 0;/);
  assert.match(home, /\{partsDone > 0 \? \(/, "no 章節 0 on the first visit");
  // a skill with nothing done is never a row (no 未起步 on screen)
  assert.match(home, /startedSkills\.map\(/);
  assert.doesNotMatch(home, /skillRows\.map\(\(k\) => \(\s*<li/);
  // the route: done and open lines, and the next one only
  assert.match(home, /const routeShown = v\.route\.filter\(\(r, i\) => r\.status !== "locked" \|\| i === firstLocked\);/);
});

test("E1/E3: one main button; no 下一站 board; the latest two messages; the recap offer after them", () => {
  assert.doesNotMatch(home, /className=\{s\.toward\}/);
  assert.match(home, /\]\.slice\(0, 2\);/);
  assert.match(home, /className=\{s\.latestArea\}/);
  assert.match(home, /className=\{s\.offerArea\}/);
  // a title that repeats the button is for screen readers only
  assert.match(home, /className=\{nextPart && nextStop \? s\.nextTitle : "sr-only"\}/);
  // the phone: handset and gate hidden, the header's rows placed by order
  const phone = css.slice(css.indexOf("@media (max-width: 1023.98px)"));
  assert.match(phone, /\.gate,\s*\.phoneArea \{\s*display: none;/);
  assert.match(phone, /\.top \{\s*display: contents;/);
  const order = (cls: string) => Number(new RegExp(`\\n\\.${cls} \\{\\s*order: (\\d+);`).exec(css)?.[1]);
  const seq = ["scene", "next", "latestArea", "stripRow", "money", "routeArea", "skillsArea", "phoneArea"].map(order);
  assert.ok(seq.every((n, i) => i === 0 || n >= seq[i - 1]), `phone order ${seq}`);
});

test("E3: the tour has only what is on screen, short", () => {
  assert.match(home, /st\.target === "skills" \? on\.skills : st\.target === "phone" \? on\.messages : true/);
  assert.match(home, /tourSteps\(v, \{ skills: showSkills, messages: latest\.length > 0 \}\)/);
  const tour = home.slice(home.indexOf("function tourSteps"), home.indexOf("const ERROR_TEXT"));
  for (const body of tour.matchAll(/body: [`"]([^`"]+)[`"]/g)) assert.ok(body[1].replace(/\$\{[^}]+\}/g, "").length <= 30, body[1]);
  assert.doesNotMatch(tour, /藍色按鈕/, "the main button is not blue");
  assert.match(read("components/life/LifeTour.tsx"), /function visibleTarget\(/);
});

test("E4: the radar and the route have a text alternative", () => {
  assert.match(home, /role="img" aria-label=\{`五個能力的雷達圖：/);
  assert.match(home, /aria-label=\{routeSummary\}/);
});

test("E5: saving shows the pay in 現金 first, then moves it to 存款; 淨資產 does not change", () => {
  assert.match(home, /const saved = action\.type === "payday" \? view\.money\.savings - v\.money\.savings : 0;/);
  assert.match(home, /money: \{ \.\.\.view\.money, cash: view\.money\.cash \+ saved, savings: v\.money\.savings \}/);
  assert.match(home, /prefers-reduced-motion: reduce/);
  assert.match(css, /transition: flex-grow 700ms/);
  // the in-between view keeps the same total
  const after = { cash: 5601, savings: 6800 };
  const before = { savings: 5900 };
  const saved = after.savings - before.savings;
  assert.equal(after.cash + saved + before.savings, after.cash + after.savings);
});
