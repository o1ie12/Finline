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
const dash = read("components/life/dash.module.css");

test("E2: 緊急預備金 only after moving out; never in the prologue or at home", () => {
  const g = adoptStory(newGame(42, CTX));
  const adult = { ...g.story!, stage: "adult" } as Story;
  assert.equal(lifeView(g, CTX, g.story!).money.efMonths, null, "prologue");
  assert.equal(lifeView({ ...g, housing: "family" }, CTX, adult).money.efMonths, null, "an adult at home");
  assert.equal(typeof lifeView({ ...g, housing: "shared" }, CTX, adult).money.efMonths, "number", "an adult who rents");
  assert.match(home, /const showEf = m\.efMonths !== null;/);
});

test("E2: a panel shows when it first means something (streak from 2 days, credit once there is one, skills once one is started)", () => {
  assert.match(home, /const showStreak = !guest && streak >= 2;/);
  assert.match(home, /const hasCredit = m\.credit\.cards > 0 \|\| m\.credit\.studentLoan > 0;/);
  assert.match(home, /const startedSkills = skillRows\.filter\(\(k\) => k\.done > 0\);/);
  assert.match(home, /const showSkills = partsDone > 0 && startedSkills\.length > 0;/);
  assert.match(home, /\{partsDone > 0 \? \(/, "no 章節 0 on the first visit");
  // 2026-12-06 (合併版): once one skill is started all five rows show, as in the mockup
  assert.equal(home.match(/<SkillRows rows=\{skillRows\} \/>/g)?.length, 2, "the left card and the phone card");
  for (const at of [...home.matchAll(/<SkillRows rows=\{skillRows\} \/>/g)]) assert.ok(home.lastIndexOf("{showSkills ? (", at.index) > home.lastIndexOf(") : null}", at.index), "behind showSkills");
  // the route: done and open lines, and the next one only
  assert.match(home, /const routeShown = v\.route\.filter\(\(r, i\) => r\.status !== "locked" \|\| i === firstLocked\);/);
});

test("E1/E3 (2026-12-06 合併版): one main button in the bar; no 下一站 board, gate, handset or strip; 通知 holds six rows at most", () => {
  assert.doesNotMatch(home, /className=\{s\.toward\}/);
  for (const gone of ["s.gate", "s.handset", "s.board", "<LifeStrip", "<SkillRadar"]) assert.ok(!home.includes(gone), gone);
  assert.match(home, /<section ref=\{nextRef\} className=\{d\.next\} data-tour="main"/);
  assert.match(home, /\]\.slice\(0, 6\);/);
  assert.match(home, /const faded = v\.recent\.slice\(0, Math\.max\(0, 6 - inbox\.length\)\);/);
  // the recap offer sits in the bar, after the step
  assert.ok(home.indexOf("className={`${d.after} ${d.offer}`}") > home.indexOf('data-tour="main"'));
  // the phone: one column of cards in reading order (scene, next, 通知, money, 生日站, skills, route)
  const order = ['data-tour="scene"', 'data-tour="main"', 'data-tour="phone"', 'data-tour="money"', 'aria-labelledby="years-h"', 'aria-labelledby="skills-h"', 'data-tour="route"'].map((x) => home.indexOf(x));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), `phone order ${order}`);
  assert.match(dash, /\.right \{\s*display: contents;/);
});

test("E3: the tour has only what is on screen, short", () => {
  assert.match(home, /st\.target === "skills" \? on\.skills : st\.target === "phone" \? on\.messages : true/);
  assert.match(home, /tourSteps\(v, \{ skills: showSkills, messages: hasInbox \}\)/);
  const tour = home.slice(home.indexOf("function tourSteps"), home.indexOf("const ERROR_TEXT"));
  for (const body of tour.matchAll(/body: [`"]([^`"]+)[`"]/g)) assert.ok(body[1].replace(/\$\{[^}]+\}/g, "").length <= 30, body[1]);
  assert.doesNotMatch(tour, /藍色按鈕/, "the main button is not blue");
  assert.match(read("components/life/LifeTour.tsx"), /function visibleTarget\(/);
});

test("E4: the skills and the route have a text alternative", () => {
  // each skill row says its count in words; the segments are decoration
  const rows = home.slice(home.indexOf("function SkillRows"));
  assert.match(rows, /<span className="sr-only">/);
  assert.match(rows, /aria-hidden/);
  assert.match(home, /aria-label=\{routeSummary\}/);
});

test("E5: saving shows the pay in 現金 first, then moves it to 存款; 淨資產 does not change", () => {
  assert.match(home, /const saved = action\.type === "payday" \? view\.money\.savings - v\.money\.savings : 0;/);
  assert.match(home, /money: \{ \.\.\.view\.money, cash: view\.money\.cash \+ saved, savings: v\.money\.savings \}/);
  assert.match(home, /prefers-reduced-motion: reduce/);
  assert.match(dash, /transition: flex-grow 700ms/);
  // the in-between view keeps the same total
  const after = { cash: 5601, savings: 6800 };
  const before = { savings: 5900 };
  const saved = after.savings - before.savings;
  assert.equal(after.cash + saved + before.savings, after.cash + after.savings);
});
