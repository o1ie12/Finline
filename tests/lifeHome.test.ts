/**
 * The 人生 home after the 合併版 mockup (2026-12-06): the birthday line, the
 * faded decisions in 通知 and the 之後 line all come from lifeView, pure.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/lifeHome.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { newGame, type GameContext } from "@/lib/lifeGame/engine";
import { adoptStory } from "@/lib/lifeGame/lifeCore";
import { lifeView, recentOf, upcomingOf, yearsOf } from "@/lib/lifeGame/lifeView";
import { birthdayStations, fitStations, signed, stopWidth } from "@/lib/lifeGame/birthdayLine";
import { CHAPTERS, CHAPTER_PARTS } from "@/lib/lifeGame/chapters";
import type { Story } from "@/lib/lifeGame/story";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const CTX: GameContext = { completed: new Set(), profile: {}, studentLoanMonthly: null };

const fresh = () => adoptStory(newGame(42, CTX));
const recap = (age: number, start: number, end: number, best: string | null = null, worst: string | null = null) => ({ age, best, worst, netWorthStart: start, netWorthEnd: end, seen: true });

test("a brand-new save shows no past stations: only now and the years ahead", () => {
  const g = fresh();
  const v = lifeView(g, CTX, g.story!);
  assert.deepEqual(v.years, []);
  assert.deepEqual(v.recent, []);
  const st = birthdayStations(v);
  assert.equal(st.filter((x) => x.kind === "past" || x.kind === "start").length, 0);
  assert.equal(st[0].kind, "now");
  assert.equal(st[0].age, v.ageYears);
  assert.ok(st.slice(1).every((x) => x.kind === "future" && x.figure === null));
  assert.equal(st.at(-1)!.age, 22, "the line runs to 22 before working life");
});

test("the birthday line is built from v.years: a start station, one per birthday, the last one is now", () => {
  const g = fresh();
  const story: Story = { ...g.story!, recaps: [recap(17, 7000, 91216, "存下打工錢", null), recap(18, 91216, 206932), recap(19, 206932, 156932, null, "分期買新手機")] };
  const years = yearsOf(story);
  assert.deepEqual(
    years.map((y) => [y.age, y.change]),
    [
      [17, 84216],
      [18, 115716],
      [19, -50000],
    ],
  );
  const st = birthdayStations({ stage: "bridge", ageYears: 19, years });
  assert.deepEqual(
    st.map((x) => [x.age, x.kind, x.figure]),
    [
      [16, "start", "7,000"],
      [17, "past", "+84,216"],
      [18, "past", "+115,716"],
      [19, "now", "−50,000"],
      [20, "future", null],
      [21, "future", null],
      [22, "future", null],
    ],
  );
  // a station with a year opens it: 最好的決定 and 最想重來的
  assert.equal(st[3].year?.worst, "分期買新手機");
  // without future stations (a narrow line)
  assert.equal(birthdayStations({ stage: "bridge", ageYears: 19, years }, { future: false }).at(-1)!.age, 19);
});

test("in adult life the line keeps the last four birthdays and two ahead, with no start station", () => {
  const years = yearsOf({ ...fresh().story!, recaps: [16, 17, 18, 19, 20, 21].map((a) => recap(a, 0, 1000)) });
  const st = birthdayStations({ stage: "adult", ageYears: 22, years });
  assert.deepEqual(
    st.map((x) => `${x.age}${x.kind[0]}`),
    ["18p", "19p", "20p", "21p", "22n", "23f", "24f"],
  );
});

test("a change is signed with a real minus and never coloured", () => {
  assert.equal(signed(85934), "+85,934");
  assert.equal(signed(-50000), "−50,000");
  assert.equal(signed(0), "0");
  // no red or green class on a birthday's change, in the line or its stylesheet
  const tsx = read("components/life/BirthdayLine.tsx");
  const css = read("components/life/birthdayLine.module.css");
  for (const bad of [/\b(up|down|gain|loss|neg|pos)\b/, /--life-(down|up|go|warn)/, /--money-(gain|loss)/]) {
    assert.doesNotMatch(tsx.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""), bad, `${bad} in BirthdayLine.tsx`);
    assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), bad, `${bad} in birthdayLine.module.css`);
  }
  assert.match(css, /\.fig \{[^}]*color: var\(--life-ink-2\)/);
});

test("fitStations drops the years ahead first, then the oldest, and keeps now", () => {
  const years = yearsOf({ ...fresh().story!, recaps: [recap(17, 7000, 91216), recap(18, 91216, 206932), recap(19, 206932, 156932)] });
  const all = birthdayStations({ stage: "bridge", ageYears: 19, years });
  const need = (xs: typeof all) => xs.reduce((n, x) => n + stopWidth(x), 0);
  assert.equal(fitStations(all, 10_000), all);
  const noFuture = all.filter((x) => x.kind !== "future");
  assert.deepEqual(fitStations(all, need(noFuture)), noFuture);
  const tight = fitStations(all, need(noFuture) - 1);
  assert.equal(tight[0].age, 17, "the start station went first");
  assert.ok(tight.some((x) => x.kind === "now"));
  assert.ok(need(tight) <= need(noFuture) - 1, "it fits");
  assert.equal(fitStations(all, 1).length, 1);
  assert.equal(fitStations(all, 1)[0].kind, "now");
});

test("recent: the last three decisions, newest first, with the age they were made at", () => {
  const story: Story = {
    ...fresh().story!,
    decisions: [
      { key: "a", stage: "prologue", ageMonths: 16 * 12 + 1, label: "手機方案", choice: "399", safety: 1 },
      { key: "b", stage: "prologue", ageMonths: 17 * 12 + 2, label: "十八歲之後", choice: "念大學", safety: 0 },
      { key: "c", stage: "bridge", ageMonths: 18 * 12 + 3, label: "第一個分期邀請", choice: "分期買新手機", safety: -1 },
      { key: "d", stage: "bridge", ageMonths: 19 * 12, label: "機車", choice: "二手 25,000", safety: 0 },
    ],
  };
  assert.deepEqual(
    recentOf(story).map((d) => [d.label, d.age]),
    [
      ["機車", 19],
      ["第一個分期邀請", 18],
      ["十八歲之後", 17],
    ],
  );
});

test("upcoming: the next two unopened parts in trigger order, never a hidden or optional chapter", () => {
  const story = fresh().story!;
  const up = upcomingOf(story);
  assert.equal(up.length, 2);
  // the same two, worked out by hand from the prologue triggers
  const hiddenOrOptional = new Set<string>(CHAPTERS.filter((c) => c.hidden || c.optional).map((c) => c.slug));
  const expected = CHAPTER_PARTS.filter((p) => p.trigger.stage === "prologue" && !story.chapters[p.key] && !hiddenOrOptional.has(p.slug))
    .sort((a, b) => (a.trigger as { month: number }).month - (b.trigger as { month: number }).month || a.part - b.part)
    .slice(0, 2)
    .map((p) => p.key);
  assert.deepEqual(
    up.map((u) => u.key),
    expected,
  );
  for (const u of up) {
    assert.ok(u.when && u.line && u.moment, JSON.stringify(u));
    assert.ok(!hiddenOrOptional.has(u.key.split(":")[0]), u.key);
  }
  // an opened part is never upcoming
  const opened: Story = { ...story, chapters: { ...story.chapters, [up[0].key]: { status: "open", openedAt: "2026-12-06T00:00:00Z", openedMonth: 0, doneAt: null } } };
  assert.ok(!upcomingOf(opened).some((u) => u.key === up[0].key));
  assert.equal(upcomingOf(opened)[0].key, up[1].key);
});

test("the home draws the line from v.years and passes the room the wide fit", () => {
  const home = read("components/life/LifeHome.tsx");
  assert.match(home, /<BirthdayLine view=\{v\}/);
  assert.match(home, /<LifeRoom[^>]*fit="wide"/);
  assert.match(read("components/life/BirthdayLine.tsx"), /birthdayStations\(view/);
  // RULE 6: nothing about the person or the room reads money
  const room = read("components/life/LifeRoom.tsx");
  assert.doesNotMatch(room, /money|netWorth|cash|savings/i);
});

test("upcoming in working life names the month, not 出社會", () => {
  const adult: Story = { ...fresh().story!, stage: "adult", prologue: null };
  const up = upcomingOf(adult);
  assert.ok(up.length > 0);
  for (const u of up) assert.match(u.when, /^(第 \d+ 個月|預備金滿三個月)$/, u.when);
});
