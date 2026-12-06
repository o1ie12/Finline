/**
 * 人生 Phases 2 and 3: the prologue, chapter triggers, 如果當初, the pay slip,
 * the bridge, the save migration, milestones and the server's pure guards.
 *
 * Run: npx tsx --test tests/lifeStory.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { newGame, type GameContext } from "@/lib/lifeGame/engine";
import { LifeStateSchema } from "@/lib/lifeGame/types";
import { STATE_VERSION } from "@/lib/lifeGame/constants";
import { CHAPTERS, CHAPTER_PARTS, partOf } from "@/lib/lifeGame/chapters";
import { PART_TIME, PROLOGUE_CARDS, PROLOGUE_MONTHS, ALLOWANCE, partTimeHourly, cardBody } from "@/lib/lifeGame/prologueCards";
import {
  applyStoryAction,
  newStory,
  partTimeSlip,
  prologueCalendarMonth,
  saveAmount,
  whatIf,
  waitingParts,
  finishPart,
  holdingPart,
  type Story,
  type StoryAction,
  type StoryCtx,
  StorySchema,
} from "@/lib/lifeGame/story";
import { adoptStory, adultGuard, afterAdultAction, quickQuestions } from "@/lib/lifeGame/lifeCore";
import { lifeView } from "@/lib/lifeGame/lifeView";
import { getPrePostQuestions, scoreAnswers } from "@/lib/prePostQuestions";
import { LINES, type LineSlug } from "@/lib/lines";
import { lessonForStation } from "@/lib/tasks/registry";
import { isRude } from "@/lib/avatar";

const CTX: GameContext = { completed: new Set(), profile: {}, studentLoanMonthly: null };
const sctx = (over: Partial<StoryCtx> = {}): StoryCtx => ({ nowIso: "2026-12-04T00:00:00.000Z", draw: () => 0.5, summerJob: false, pensionRate: 0, ...over });

function must(s: Story, a: StoryAction, ctx = sctx()): Story {
  const r = applyStoryAction(s, a, ctx);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.story;
}

/** Finish every open chapter part (as the chapter page would after its station). */
function clearChapters(s: Story): Story {
  const c = structuredClone(s);
  for (const p of waitingParts(c)) finishPart(c, p.key, CHAPTERS.find((x) => x.slug === p.slug)!.skill, "2026-12-04T00:00:00.000Z");
  return c;
}

/** Play one prologue month with the last option, playing chapters as they open; `seen` records when each opened. */
function playMonth(s: Story, save: "none" | "some" | "most" = "some", seen?: Record<string, string>): Story {
  const mark = (x: Story, when: string) => {
    if (seen) for (const k of Object.keys(x.chapters)) if (!(k in seen)) seen[k] = when;
  };
  mark(s, `${s.prologue!.month}:start`);
  let x = clearChapters(s);
  x = must(x, { type: "payday", save });
  if (x.prologue!.phase === "card") {
    const card = PROLOGUE_CARDS.find((c) => c.month === x.prologue!.month)!;
    x = must(x, { type: "card", option: card.options[card.options.length - 1].id });
    mark(x, `${x.prologue!.month}:card`);
    x = clearChapters(x);
  }
  return must(x, { type: "endMonth" });
}

function onboarded(): Story {
  return must(newStory(), { type: "onboard", school: { track: "general", dept: null } });
}

test("every chapter part runs a real station of its line, with content", () => {
  const keys = new Set<string>();
  for (const p of CHAPTER_PARTS) {
    assert.ok(!keys.has(p.key), `duplicate ${p.key}`);
    keys.add(p.key);
    const line = LINES.find((l) => l.slug === p.slug)!;
    assert.ok(line.stationModules.includes(p.station), `${p.key}: station ${p.station} not on ${p.slug}`);
    assert.ok(lessonForStation(p.slug, p.station), `${p.key}: no lesson`);
  }
  // Every line is a chapter.
  assert.deepEqual(new Set(CHAPTERS.map((c) => c.slug)), new Set(LINES.map((l) => l.slug)));
});

test("Phase C: month 0 completes before any chapter; the part opens after the summary and holds only after 2 months", () => {
  let s = onboarded();
  assert.deepEqual(s.chapters, {}, "nothing opens at onboarding");
  s = must(s, { type: "payday", save: "some" });
  s = must(s, { type: "card", option: "plus" });
  assert.deepEqual(s.chapters, {}, "nothing opens on the card");
  s = must(s, { type: "endMonth" });
  assert.equal(s.chapters["qixin:1"]?.status, "open");
  assert.equal(s.chapters["qixin:1"]?.openedMonth, 0);
  // Month 1 plays whole, and month 2 up to its summary.
  for (const a of [{ type: "payday", save: "none" }, { type: "card", option: "skip" }, { type: "endMonth" }, { type: "payday", save: "none" }, { type: "card", option: "never" }] as StoryAction[]) s = must(s, a);
  assert.equal(s.prologue!.month, 2);
  assert.equal(holdingPart(s)?.key, "qixin:1");
  assert.deepEqual(applyStoryAction(s, { type: "endMonth" }, sctx()), { ok: false, error: "chapter_waiting" });
  // Played: the month goes on.
  s = must(clearChapters(s), { type: "endMonth" });
  assert.equal(s.prologue!.month, 3);
  const bad = applyStoryAction(newStory(), { type: "onboard", school: { track: "general", dept: "電機科" } }, sctx());
  assert.equal(bad.ok, false);
  const before = applyStoryAction(newStory(), { type: "payday", save: "some" }, sctx());
  assert.deepEqual(before, { ok: false, error: "not_onboarded" });
});

test("payday puts the allowance in and saves first; month end pays the phone plan", () => {
  let s = clearChapters(onboarded());
  const cash0 = s.prologue!.cash;
  const bank0 = s.prologue!.bank;
  s = must(s, { type: "payday", save: "some" });
  const saved = saveAmount(ALLOWANCE, "some");
  assert.equal(saved, 900);
  assert.equal(s.prologue!.bank, bank0 + saved);
  assert.equal(s.prologue!.cash, cash0 + ALLOWANCE - saved);
  assert.equal(s.prologue!.phase, "card"); // month 0 has the phone plan card
  s = must(s, { type: "card", option: "basic" });
  assert.equal(s.prologue!.monthly.phone, 399);
  const cashBeforeEnd = s.prologue!.cash;
  s = must(s, { type: "endMonth" });
  assert.equal(s.prologue!.cash, cashBeforeEnd - 399);
  assert.equal(s.prologue!.month, 1);
  assert.equal(s.prologue!.phase, "payday");
});

test("the part-time slip: 勞保 on the part-time bracket, 健保 with the parents, no tax", () => {
  const in2026 = "2026-12-06T12:00:00+08:00";
  assert.equal(partTimeHourly(in2026), 196);
  const slip = partTimeSlip(PART_TIME.hoursPerMonth, 0, in2026);
  assert.equal(slip.gross, 40 * 196);
  // 7,840 is insured at 11,100: the official 勞保局 table's employee share is 277.
  assert.equal(slip.labor, 277);
  assert.equal(slip.health, 0);
  assert.equal(slip.taxWithheld, 0);
  assert.equal(slip.net, slip.gross - slip.labor);
  // 自提 is on the 月提繳工資 bracket: 7,840 → 8,700, 6% = 522.
  const withPension = partTimeSlip(40, 0.06, in2026);
  assert.equal(withPension.pensionSelf, 522);
  assert.equal(withPension.net, withPension.gross - withPension.labor - withPension.pensionSelf);
  // The summer job's 80 hours (15,680) go on the below-minimum bracket 15,840.
  assert.equal(partTimeSlip(80, 0, in2026).labor, 396);
  // At or over the monthly minimum the full-time table applies: 31,360 → 31,800.
  assert.equal(partTimeSlip(160, 0, in2026).labor, 795);
});

test("the part-time slip moves to 2027's rules on 2027-01-01 (Taipei time, D10)", () => {
  // 2026-12-31 16:00 UTC is 2027-01-01 00:00 in Taipei.
  assert.equal(partTimeHourly("2026-12-31T15:59:59Z"), 196);
  assert.equal(partTimeHourly("2026-12-31T16:00:00Z"), 205);
  const on = "2027-01-01T09:00:00+08:00";
  const slip = partTimeSlip(40, 0, on);
  assert.equal(slip.gross, 40 * 205); // 8,200
  // Still the part-time bracket 11,100; 2027's share at 12% + 1% is 288.
  assert.equal(slip.labor, 288);
  assert.equal(partTimeSlip(40, 0.06, on).pensionSelf, 522); // 8,200 → 8,700
  // 80 hours = 16,400 → the below-minimum bracket 16,500: 429.
  assert.equal(partTimeSlip(80, 0, on).labor, 429);
  // 160 hours = 32,800, over 2027's 30,900: the full-time 33,300 → 866.
  assert.equal(partTimeSlip(160, 0, on).labor, 866);
  // The job offer's text names the hourly wage of the day.
  const offer = PROLOGUE_CARDS.find((c) => c.id === "partTimeOffer")!;
  assert.match(cardBody(offer, "2026-12-06"), /時薪 196，/);
  assert.match(cardBody(offer, on), /時薪 205，/);
});

test("taking the weekend job brings a pay slip from the next payday", () => {
  let s = playMonth(onboarded()); // month 0
  s = clearChapters(s);
  s = must(s, { type: "payday", save: "none" });
  s = must(s, { type: "card", option: "take" });
  s = must(s, { type: "endMonth" });
  s = clearChapters(s);
  s = must(s, { type: "payday", save: "none" });
  assert.ok(s.prologue!.slip);
  assert.equal(s.prologue!.income, ALLOWANCE + s.prologue!.slip!.net);
  assert.ok(s.milestones.includes("firstPay"));
});

test("an old save keeps its pay slip; only the next payday uses the 2026 brackets (fix/pre-pilot Phase 2)", () => {
  let s = playMonth(onboarded());
  s = clearChapters(s);
  s = must(s, { type: "payday", save: "none" });
  s = must(s, { type: "card", option: "take" });
  s = must(s, { type: "endMonth" });
  s = clearChapters(s);
  s = must(s, { type: "payday", save: "none" });
  // The slip as the old calculation stored it: 11,100 × 12.5% × 20% = 278.
  const old = { ...s, prologue: { ...s.prologue!, slip: { ...s.prologue!.slip!, labor: 278, net: 7_840 - 278 } } };
  const loaded = StorySchema.parse(JSON.parse(JSON.stringify(old)));
  assert.equal(loaded.prologue!.slip!.labor, 278);
  assert.equal(loaded.prologue!.slip!.net, 7_562);
  // The next month is paid on the new table.
  let next = loaded;
  if (next.prologue!.phase === "card") {
    const card = PROLOGUE_CARDS.find((c) => c.month === next.prologue!.month)!;
    next = must(next, { type: "card", option: card.options[card.options.length - 1].id });
  }
  next = must(clearChapters(next), { type: "endMonth" });
  next = must(clearChapters(next), { type: "payday", save: "none" });
  assert.equal(next.prologue!.slip!.labor, 277);
});

test("如果當初 replays the month from a copy and never changes the real life", () => {
  let s = playMonth(onboarded());
  s = clearChapters(s);
  s = must(s, { type: "payday", save: "none" });
  s = must(s, { type: "card", option: "take" });
  const real = structuredClone(s);
  const view = whatIf(s);
  assert.ok(view);
  assert.equal(view.card.id, "partTimeOffer");
  assert.equal(view.others.length, 1);
  assert.deepEqual(s, real, "whatIf() must be pure");
  const seen = must(s, { type: "whatIf" });
  assert.deepEqual({ ...seen, whatIfSeen: [] }, { ...real, whatIfSeen: [] });
  assert.deepEqual(seen.whatIfSeen, ["partTimeOffer"]);
  assert.equal(seen.prologue!.hasJob, true);
});

test("a scam turned down is a milestone; paying one costs real money", () => {
  let s = onboarded();
  for (let m = 0; m < 3; m++) s = playMonth(s);
  s = clearChapters(s);
  s = must(s, { type: "payday", save: "none" });
  assert.equal(s.prologue!.month, 3);
  const before = s.prologue!.cash + s.prologue!.bank;
  const paid = must(s, { type: "card", option: "pay" });
  assert.equal(paid.prologue!.cash + paid.prologue!.bank, before - 1_800);
  assert.ok(!paid.milestones.includes("scamRefused"));
  const refused = must(s, { type: "card", option: "check" });
  assert.ok(refused.milestones.includes("scamRefused"));
  // 詐騙線 opens after the month's summary (客服站, D1 option a), and the month's end goes on.
  assert.equal(refused.chapters["zhapian:1"], undefined);
  const next = must(refused, { type: "endMonth" });
  assert.equal(next.chapters["zhapian:1"]?.status, "open");
  assert.equal(partOf("zhapian:1")?.station, 11);
});

test("chapters open at their months, in order, and the prologue ends at graduation", () => {
  let s = onboarded();
  const opened: Record<string, string> = {};
  while (s.stage === "prologue") s = playMonth(s, "some", opened);
  // Each part opens at the end of the month it follows, so it is first seen at the next month's start.
  for (const p of CHAPTER_PARTS.filter((x) => x.trigger.stage === "prologue")) {
    const t = p.trigger as { month: number };
    assert.equal(opened[p.key], `${t.month + 1}:start`, p.key);
    // The decision it names is that month's message.
    if (p.follows?.startsWith("card:")) assert.equal(PROLOGUE_CARDS.find((c) => c.month === t.month)?.id, p.follows.slice(5), `${p.key}: follows another month`);
  }
  assert.equal(s.stage, "bridge");
  assert.equal(s.bridge!.phase, "choose");
  // Two June birthdays in the prologue: 17 and 18.
  assert.deepEqual(s.recaps.map((r) => r.age), [17, 18]);
  assert.ok(s.milestones.includes("chapterAll"));
  assert.equal(prologueCalendarMonth(PROLOGUE_MONTHS - 1), 6);
});

test("the bridge: a path, four yearly cards, then the adult life starts with the money", () => {
  let s = onboarded();
  while (s.stage === "prologue") s = playMonth(s);
  s = must(s, { type: "bridgePath", path: "university" });
  // The path is the decision: 學貸 and 租屋 follow it. 分期 follows year 0's card, not before it.
  assert.equal(s.chapters["xuedai:1"]?.status, "open");
  assert.equal(s.chapters["zuwu:1"]?.status, "open");
  assert.equal(s.chapters["xinyong:1"], undefined);
  // D9: a waiting bridge part holds the next year.
  assert.deepEqual(applyStoryAction(s, { type: "bridgeYear", option: "keep" }, sctx()), { ok: false, error: "chapter_waiting" });
  for (let y = 0; y < 4; y++) {
    s = clearChapters(s);
    const opt = ["keep", "transit", "no", "fund"][y];
    s = must(s, { type: "bridgeYear", option: opt });
    if (y === 0) {
      assert.equal(s.chapters["xinyong:1"]?.status, "open");
      assert.equal(s.chapters["zhapian:4"]?.status, "open");
      assert.equal(partOf("zhapian:4")?.station, 13);
    }
    // 假投資站 after the 穩賺 5% card (year 2), on either path.
    if (y === 1) assert.equal(s.chapters["zhapian:5"], undefined);
    if (y === 2) {
      assert.equal(s.chapters["zhapian:5"]?.status, "open");
      assert.equal(partOf("zhapian:5")?.station, 9);
    }
  }
  assert.equal(s.bridge!.year, 4);
  assert.ok(s.bridge!.loan > 0);
  s = must(s, { type: "startAdult" });
  assert.equal(s.stage, "adult");
  const adult = newGame(7, CTX, { cash: s.bridge!.cash, demand: s.bridge!.bank });
  assert.equal(adult.accounts.demand, s.bridge!.bank);
  // The adult engine refuses story actions.
  assert.equal(applyStoryAction(s, { type: "payday", save: "some" }, sctx()).ok, false);
});

test("a v1 save reads as version 2 with no story; adopting gives a fresh or an adult life", () => {
  const g = newGame(42, CTX);
  const v1 = { ...g, version: 1 } as Record<string, unknown>;
  delete v1.story;
  const parsed = LifeStateSchema.parse(v1);
  assert.equal(parsed.version, STATE_VERSION);
  assert.equal(parsed.story, null);
  assert.equal(adoptStory(parsed).story?.stage, "prologue");
  const played = { ...parsed, turn: 5 };
  const adopted = adoptStory(played);
  assert.equal(adopted.story?.stage, "adult");
  assert.equal(adopted.story?.onboarded, true);
  // A save that already has a story keeps it.
  assert.equal(adoptStory(adopted), adopted);
});

test("the adult API waits for the life to reach it, and for a waiting chapter", () => {
  const g = newGame(42, CTX);
  assert.equal(adultGuard(g), null); // no story: class teams and old saves play as before
  const young = { ...g, story: onboarded() };
  assert.equal(adultGuard(young), "not_adult");
  const adult = adoptStory({ ...g, turn: 3 });
  assert.equal(adultGuard(adult), null);
  const later = afterAdultAction(adult, { ...adult, turn: 3 });
  assert.equal(later.story!.chapters["baoxian:1"]?.status, "open");
  assert.equal(later.story!.chapters["baoxian:1"]?.openedMonth, 3);
  const at10 = afterAdultAction(later, { ...later, turn: 10 });
  assert.equal(at10.story!.chapters["baoshui:2"], undefined, "a chapter's later part waits for its earlier ones");
  // Phase C: offered for 2 turns before it holds the payday.
  assert.equal(adultGuard({ ...later, phase: "payday" }), null);
  assert.equal(adultGuard({ ...later, turn: 4, phase: "payday" }), null);
  assert.equal(adultGuard({ ...later, turn: 5, phase: "payday" }), "chapter_waiting");
  assert.equal(adultGuard({ ...later, turn: 5, phase: "actions" }), null);
});

test("quick questions: the same three before and after, scored only from answers", () => {
  for (const slug of LINES.map((l) => l.slug) as LineSlug[]) {
    const a = quickQuestions(9, slug);
    const b = quickQuestions(9, slug);
    assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id));
    assert.ok(a.length <= 3);
    if (getPrePostQuestions(slug).length >= 3) assert.equal(a.length, 3);
  }
  const qs = quickQuestions(9, "qixin");
  const right = Object.fromEntries(qs.map((q) => [q.id, q.answer]));
  assert.deepEqual(scoreAnswers(qs, right), { score: qs.length, total: qs.length });
  const wrong = Object.fromEntries(qs.map((q) => [q.id, (q.answer + 1) % q.options.length]));
  assert.deepEqual(scoreAnswers(qs, wrong), { score: 0, total: qs.length });
  assert.equal(scoreAnswers(qs, { score: 3 }), null);
  assert.equal(scoreAnswers(qs, { ...right, [qs[0].id]: 99 }), null);
  assert.equal(scoreAnswers(qs, null), null);
});

test("the home view never sends a choice's score or the seed", () => {
  const g = adoptStory(newGame(42, CTX));
  const story = clearChapters(must(g.story!, { type: "onboard", school: { track: "vocational", dept: "電機科" } }));
  const s2 = must(story, { type: "payday", save: "some" });
  const view = lifeView({ ...g, story: s2 }, CTX, s2);
  const json = JSON.stringify(view);
  assert.doesNotMatch(json, /"safety"|"seed"/);
  assert.equal(view.main.kind, "card");
  assert.equal(view.money.efMonths, null);
  assert.equal(view.route.find((r) => r.slug === "zhapian")?.name, "手機裡的訊息");
  assert.equal(partOf("qixin:1")?.station, 1);
});

test("nicknames: rude words are caught with spacing and case tricks", () => {
  assert.equal(isRude("小明"), false);
  assert.equal(isRude("靠 北"), true);
  assert.equal(isRude("F.u.c.k"), true);
  assert.equal(isRude("幹部"), false);
});
