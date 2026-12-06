import { z } from "zod";
import { minimumWage } from "./constants";
import type { PayDate } from "@/lib/payroll/brackets";
import { CHAPTERS, CHAPTER_PARTS, type ChapterPart, type Skill } from "./chapters";
import {
  ALLOWANCE,
  PART_TIME,
  partTimeHourly,
  PROLOGUE_MONTHS,
  PROLOGUE_START_AGE_MONTHS,
  PROLOGUE_START_BANK,
  PROLOGUE_START_CALENDAR_MONTH,
  PROLOGUE_START_CASH,
  SUMMER_HOURS,
  cardForMonth,
  findCard,
  type CardOption,
  type PrologueCard,
} from "./prologueCards";
import { payslipFor } from "./payroll";

/**
 * 人生: the life around the adult engine (STATE_VERSION 2, `LifeState.story`).
 *
 * One save, one life: the prologue (高二 to graduation, a month a turn), the
 * bridge (18 to 22, a card a year), then the adult engine as it was. Chapters
 * (the course lines) open at their moments (chapters.ts). Everything here is
 * pure and seeded; the server runs it and the browser only sends choices.
 * `story` is null on saves from before 人生 and on the class rooms' team
 * saves, which play the adult engine only.
 */

const money = z.number().int();
const nonNeg = z.number().int().nonnegative();

export const STAGES = ["prologue", "bridge", "adult"] as const;
export type Stage = (typeof STAGES)[number];

export const PHONE_APPS = ["bank", "chat", "bill", "alert", "school"] as const;
export type PhoneAppId = (typeof PHONE_APPS)[number];

export const SchoolSchema = z.object({
  track: z.enum(["general", "vocational"]),
  /** 高職's 科, from a fixed list (lib/lifeGame/story.ts VOCATIONAL_DEPTS). */
  dept: z.string().max(20).nullable(),
});
export type School = z.infer<typeof SchoolSchema>;

export const VOCATIONAL_DEPTS = ["商業經營科", "資料處理科", "電機科", "機械科", "餐飲管理科", "觀光事業科", "美容科", "幼兒保育科", "廣告設計科", "其他"] as const;

const SlipSchema = z.object({
  gross: nonNeg,
  hours: nonNeg,
  hourly: nonNeg,
  labor: nonNeg,
  health: nonNeg,
  pensionSelf: nonNeg,
  pensionRate: z.number().min(0).max(0.06),
  taxWithheld: nonNeg,
  net: money,
});
export type PrologueSlip = z.infer<typeof SlipSchema>;

export const PrologueSchema = z.object({
  month: nonNeg,
  /** Where this month stands: payday (allowance and pay in), card (the month's choice), summary. */
  phase: z.enum(["payday", "card", "summary"]),
  cash: money,
  bank: nonNeg,
  hasJob: z.boolean(),
  /** Monthly costs by key (the phone plan). */
  monthly: z.record(z.string(), nonNeg),
  /** This month: income in, what was put in the bank first, the slip, the card's result. */
  slip: SlipSchema.nullable(),
  income: nonNeg,
  saved: nonNeg,
  result: z.string().nullable(),
  /** Money lent and not yet back (示意; the friend repays or not by seed). */
  lent: nonNeg,
});
export type Prologue = z.infer<typeof PrologueSchema>;

export const BridgeSchema = z.object({
  year: nonNeg,
  path: z.enum(["university", "work"]).nullable(),
  cash: money,
  bank: nonNeg,
  /** Student loan taken so far (示意 amounts; 學貸線's sim sets the real repayment). */
  loan: nonNeg,
  phase: z.enum(["choose", "year"]),
  lastYear: z
    .object({ income: nonNeg, spending: nonNeg, saved: money, note: z.string() })
    .nullable(),
});
export type Bridge = z.infer<typeof BridgeSchema>;

export const ChapterStateSchema = z.object({
  status: z.enum(["open", "playing", "done"]),
  openedAt: z.string(),
  /**
   * STATE_VERSION 3 (Phase C): where in the life the part opened, counted in
   * its own stage: the prologue month it follows, the bridge year, or the
   * adult turn. The 2-month hold counts from here (`holdingPart`).
   */
  openedMonth: z.number().int().nonnegative(),
  doneAt: z.string().nullable(),
});

const DecisionSchema = z.object({
  key: z.string(),
  stage: z.enum(STAGES),
  /** Age in months when it was made. */
  ageMonths: nonNeg,
  label: z.string(),
  choice: z.string(),
  safety: z.number().int().min(-2).max(2),
});
export type Decision = z.infer<typeof DecisionSchema>;

/** The last big prologue choice, kept so 「如果當初」 can replay its month. */
const LastBigSchema = z.object({
  cardId: z.string(),
  chosen: z.string(),
  before: PrologueSchema,
});

const RecapSchema = z.object({
  age: nonNeg,
  best: z.string().nullable(),
  worst: z.string().nullable(),
  netWorthStart: money,
  netWorthEnd: money,
  seen: z.boolean(),
});
export type Recap = z.infer<typeof RecapSchema>;

export const StorySchema = z.object({
  stage: z.enum(STAGES),
  onboarded: z.boolean(),
  school: SchoolSchema.nullable(),
  prologue: PrologueSchema.nullable(),
  bridge: BridgeSchema.nullable(),
  /** Chapter parts by key (`qixin:1`): open, playing, done. Absent = not yet. */
  chapters: z.record(z.string(), ChapterStateSchema),
  /**
   * Chapter quick questions: score before and after, by line. `bank` is the
   * pre/post bank version the questions before were answered on (Phase D);
   * null for answers from before versions were kept here, which are never
   * compared with a score after.
   */
  quick: z.record(z.string(), z.object({ pre: nonNeg.nullable(), post: nonNeg.nullable(), total: nonNeg, bank: nonNeg.nullable() })),
  skills: z.object({ earn: nonNeg, manage: nonNeg, borrow: nonNeg, protect: nonNeg, grow: nonNeg }),
  /** Milestones reached (cosmetic badges, never money). */
  milestones: z.array(z.string()),
  decisions: z.array(DecisionSchema),
  lastBig: LastBigSchema.nullable(),
  /** 「如果當初」 views, by card id: viewed, nothing else is kept. */
  whatIfSeen: z.array(z.string()),
  recaps: z.array(RecapSchema),
  /** Net worth at the last birthday, for the next recap. */
  netWorthAtBirthday: money,
  /** 要看一下畫面怎麼看嗎？ was asked (user-flow C4, STATE_VERSION 5): it is asked once. */
  tourOffered: z.boolean(),
});
export type Story = z.infer<typeof StorySchema>;

// --- milestones (cosmetic, 02 rule: never money) ---------------------------------

export const MILESTONES = {
  firstPay: { label: "第一份薪水", icon: "coins" },
  scamRefused: { label: "識破詐騙", icon: "shield" },
  saverYear: { label: "存款一年沒動用", icon: "piggy" },
  ef3: { label: "三個月緊急預備金", icon: "lifebuoy" },
  dca: { label: "第一次定期定額", icon: "chart" },
  debtFree: { label: "卡債還清", icon: "check" },
  chapterAll: { label: "高中篇全部完成", icon: "medal" },
} as const;
export type MilestoneId = keyof typeof MILESTONES;

// --- new story ---------------------------------------------------------------------

export function newPrologue(): Prologue {
  return {
    month: 0,
    phase: "payday",
    cash: PROLOGUE_START_CASH,
    bank: PROLOGUE_START_BANK,
    hasJob: false,
    monthly: {},
    slip: null,
    income: 0,
    saved: 0,
    result: null,
    lent: 0,
  };
}

export function newStory(): Story {
  return {
    stage: "prologue",
    onboarded: false,
    school: null,
    prologue: newPrologue(),
    bridge: null,
    chapters: {},
    quick: {},
    skills: { earn: 0, manage: 0, borrow: 0, protect: 0, grow: 0 },
    milestones: [],
    decisions: [],
    lastBig: null,
    whatIfSeen: [],
    recaps: [],
    netWorthAtBirthday: PROLOGUE_START_CASH + PROLOGUE_START_BANK,
    tourOffered: false,
  };
}

/** A life that started before 人生: already an adult, nothing to onboard. */
export function adultStory(netWorth: number): Story {
  return { ...newStory(), stage: "adult", onboarded: true, prologue: null, netWorthAtBirthday: netWorth, tourOffered: true };
}

// --- time ----------------------------------------------------------------------------

export function prologueAgeMonths(month: number): number {
  return PROLOGUE_START_AGE_MONTHS + month;
}

export function prologueCalendarMonth(month: number): number {
  return ((PROLOGUE_START_CALENDAR_MONTH - 1 + month) % 12) + 1;
}

/** 高二 / 高三 for the prologue month. */
export function schoolYearLabel(month: number): string {
  return month < 10 ? "高二" : "高三";
}

export function ageYears(ageMonths: number): number {
  return Math.floor(ageMonths / 12);
}

// --- pay -----------------------------------------------------------------------------

/** Hours worked this prologue month: summer job after 職涯線 part 1 in July and August. */
export function prologueHours(month: number, summerJob: boolean): number {
  const cal = prologueCalendarMonth(month);
  if (summerJob && (cal === 7 || cal === 8)) return SUMMER_HOURS;
  return PART_TIME.hoursPerMonth;
}

/**
 * The part-time pay slip, from the site's one pay slip (lib/payroll/payslip.ts):
 * 勞保 on the part-time brackets of the 2026 勞保 table (11,100 for pay up to
 * 11,100, 12,540 up to 12,540, then the table's below-minimum brackets); 健保
 * 0 (with the parents, under 12 hours a week, docs/sources.md item 27);
 * 勞退自提 as chosen; no tax withheld (far under the withholding threshold).
 */
export function partTimeSlip(hours: number, pensionRate = 0, on?: PayDate): PrologueSlip {
  const hourly = partTimeHourly(on);
  const gross = hours * hourly;
  const p = payslipFor(gross, { partTime: true, healthWithParents: true, pensionRate, on });
  return {
    gross,
    hours,
    hourly,
    labor: p.labor,
    health: 0,
    pensionSelf: p.pensionSelf,
    pensionRate,
    taxWithheld: 0,
    net: p.net,
  };
}

/** A full-time slip for the bridge (work path) at the monthly minimum wage in force on the day. */
export function bridgeMonthlyNet(on?: PayDate): number {
  return payslipFor(minimumWage(on).monthly, { on }).net;
}

// --- prologue turn -------------------------------------------------------------------

export type StoryAction =
  | { type: "onboard"; school: School }
  | { type: "payday"; save: "none" | "some" | "most" }
  | { type: "card"; option: string }
  | { type: "endMonth" }
  | { type: "whatIf" }
  | { type: "seenRecap" }
  | { type: "tourOffer" }
  | { type: "bridgePath"; path: "university" | "work" }
  | { type: "bridgeYear"; option: string }
  | { type: "startAdult" };

export const StoryActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("onboard"), school: SchoolSchema }),
  z.object({ type: z.literal("payday"), save: z.enum(["none", "some", "most"]) }),
  z.object({ type: z.literal("card"), option: z.string().max(40) }),
  z.object({ type: z.literal("endMonth") }),
  z.object({ type: z.literal("whatIf") }),
  z.object({ type: z.literal("seenRecap") }),
  z.object({ type: z.literal("tourOffer") }),
  z.object({ type: z.literal("bridgePath"), path: z.enum(["university", "work"]) }),
  z.object({ type: z.literal("bridgeYear"), option: z.string().max(40) }),
  z.object({ type: z.literal("startAdult") }),
]);

export type StoryResult = { ok: true; story: Story } | { ok: false; error: string };

export function netWorthOfPrologue(p: Prologue): number {
  return p.cash + p.bank + p.lent;
}

function addMilestone(s: Story, id: MilestoneId): void {
  if (!s.milestones.includes(id)) s.milestones.push(id);
}

/** Chapter parts that are open or playing and not done: offered on the home. */
export function waitingParts(s: Story): ChapterPart[] {
  return CHAPTER_PARTS.filter((p) => {
    const c = s.chapters[p.key];
    return c && c.status !== "done";
  });
}

/** How many months (turns) a waiting prologue or adult part is offered before it holds the month (Phase C). */
export const HOLD_AFTER_MONTHS = 2;

/**
 * The waiting part that holds this stage now, if any (Phase C, D9).
 *   - prologue: one that has waited 2 months holds the month's end
 *     (「先把『…』這段過完，下個月才會來」).
 *   - bridge: any waiting bridge part holds the next year (D9).
 *   - adult: one that has waited 2 turns holds the next payday; never 創業線.
 * `turn` is the adult engine's turn (the story does not keep it).
 */
export function holdingPart(s: Story, turn?: number): ChapterPart | null {
  const waiting = waitingParts(s).filter((p) => p.trigger.stage === s.stage && !CHAPTERS.find((c) => c.slug === p.slug)?.optional);
  for (const p of waiting) {
    const opened = s.chapters[p.key]!.openedMonth;
    if (s.stage === "bridge") return p;
    if (s.stage === "prologue" && s.prologue && s.prologue.month - opened >= HOLD_AFTER_MONTHS) return p;
    if (s.stage === "adult" && turn !== undefined && turn - opened >= HOLD_AFTER_MONTHS) return p;
  }
  return null;
}

/** Save-first amounts on payday: nothing, about 30%, about 60% of this month's income. */
export function saveAmount(income: number, choice: "none" | "some" | "most"): number {
  if (choice === "none") return 0;
  const rate = choice === "some" ? 0.3 : 0.6;
  return Math.floor((income * rate) / 100) * 100;
}

/** Whether an option can be paid: from cash first, then the bank for a cash cost. */
export function affordable(p: Prologue, o: CardOption): boolean {
  const bankNeed = -(o.bank ?? 0);
  const cashNeed = -o.cash;
  if (bankNeed > 0 && p.bank < bankNeed) return false;
  if (cashNeed > 0 && p.cash + p.bank - Math.max(bankNeed, 0) < cashNeed) return false;
  return true;
}

/** Apply one card option to a prologue (pure; the what-if replays it). */
export function applyOption(before: Prologue, card: PrologueCard, o: CardOption): Prologue {
  const p = structuredClone(before);
  if (o.bank) p.bank += o.bank;
  if (o.cash < 0) {
    const fromCash = Math.min(p.cash, -o.cash);
    p.cash -= fromCash;
    p.bank -= -o.cash - fromCash;
  } else {
    p.cash += o.cash;
  }
  if (o.monthly) p.monthly[o.monthly.key] = o.monthly.amount;
  if (o.takesJob) p.hasJob = true;
  if (card.id === "friendLoan" && o.cash < 0) p.lent += -o.cash;
  p.bank = Math.max(p.bank, 0);
  p.result = o.result;
  p.phase = "summary";
  return p;
}

/** The month-end costs (phone plan and the like). */
export function monthlyCosts(p: Prologue): number {
  return Object.values(p.monthly).reduce((a, b) => a + b, 0);
}

/**
 * Open the chapter parts whose moment has come. Prologue parts open at the
 * end of the month they follow (`month` is the month that just ended; `slip`
 * whether it had a pay slip); bridge parts when their year begins (and on
 * their path); adult parts at their turn, when the emergency fund reaches 3
 * months, or as an optional offer.
 */
export function openChapters(
  s: Story,
  at: { stage: Stage; month?: number; slip?: boolean; year?: number; path?: "university" | "work" | null; turn?: number; efMonths?: number },
  nowIso: string,
): void {
  for (const p of CHAPTER_PARTS) {
    if (s.chapters[p.key]) continue;
    const t = p.trigger;
    let due = false;
    if (t.stage === "prologue" && at.stage === "prologue") {
      const m = at.month ?? -1;
      due = m >= t.month || (!!t.firstSlip && !!at.slip && m >= 0);
    }
    else if (t.stage === "prologue" && at.stage !== "prologue") due = false; // missed moments stay in 練習/課程
    else if (t.stage === "bridge" && at.stage === "bridge") due = (at.year ?? -1) >= t.year && (!t.path || t.path === at.path);
    else if (t.stage === "adult" && at.stage === "adult") {
      if ("turn" in t) due = (at.turn ?? -1) >= t.turn;
      else if (t.when === "efReady") due = (at.efMonths ?? 0) >= 3;
      else due = (at.turn ?? -1) >= t.fromTurn;
    }
    // Earlier parts of a chapter first.
    if (due && p.part > 1) {
      const prev = s.chapters[`${p.slug}:${p.part - 1}`];
      if (!prev) due = false;
    }
    const openedMonth = at.stage === "prologue" ? (at.month ?? 0) : at.stage === "bridge" ? (at.year ?? 0) : (at.turn ?? 0);
    if (due) s.chapters[p.key] = { status: "open", openedAt: nowIso, openedMonth: Math.max(openedMonth, 0), doneAt: null };
  }
}

/** The month's card, or null when the month has none. */
export function cardOf(p: Prologue): PrologueCard | null {
  return cardForMonth(p.month);
}

export interface StoryCtx {
  nowIso: string;
  /** Seeded draw in [0,1) for this save, month and label. */
  draw: (label: string) => number;
  /** 職涯線 part 1 done: the summer job has more hours. */
  summerJob: boolean;
  pensionRate: number;
  /**
   * Whether a waiting chapter holds the month (default true). A guest's life
   * (lib/lifeGame/guest.ts) plays without the hold: a guest can't play a
   * chapter, and it waits for them after sign-up.
   */
  holdChapters?: boolean;
}

function pushDecision(s: Story, d: Omit<Decision, "stage" | "ageMonths">, ageMonths: number): void {
  s.decisions.push({ ...d, stage: s.stage, ageMonths });
  if (s.decisions.length > 80) s.decisions.splice(0, s.decisions.length - 80);
}

/** Close the year at a birthday: best and worst choice since the last one, net worth change. */
export function birthdayRecap(s: Story, ageMonthsNow: number, netWorthNow: number): void {
  const since = ageMonthsNow - 12;
  const year = s.decisions.filter((d) => d.ageMonths > since && d.ageMonths <= ageMonthsNow);
  const sorted = [...year].sort((a, b) => b.safety - a.safety);
  const best = sorted.find((d) => d.safety > 0) ?? null;
  const worst = [...sorted].reverse().find((d) => d.safety < 0) ?? null;
  s.recaps.push({
    age: ageYears(ageMonthsNow),
    best: best ? `${best.label}：${best.choice}` : null,
    worst: worst ? `${worst.label}：${worst.choice}` : null,
    netWorthStart: s.netWorthAtBirthday,
    netWorthEnd: netWorthNow,
    seen: false,
  });
  s.netWorthAtBirthday = netWorthNow;
}

export function applyStoryAction(story: Story, action: StoryAction, ctx: StoryCtx): StoryResult {
  const s = structuredClone(story);
  if (action.type === "seenRecap") {
    for (const r of s.recaps) r.seen = true;
    return { ok: true, story: s };
  }
  // The tour offer was answered (好 or 不用): it is not asked again. Not a turn.
  if (action.type === "tourOffer") {
    s.tourOffered = true;
    return { ok: true, story: s };
  }
  if (action.type === "onboard") {
    if (s.onboarded) return { ok: false, error: "already_onboarded" };
    if (action.school.track === "general" && action.school.dept) return { ok: false, error: "dept_on_general" };
    if (action.school.track === "vocational" && action.school.dept && !(VOCATIONAL_DEPTS as readonly string[]).includes(action.school.dept)) {
      return { ok: false, error: "unknown_dept" };
    }
    s.school = action.school;
    s.onboarded = true;
    // Phase C: no part opens before the first month is played.
    return { ok: true, story: s };
  }
  if (!s.onboarded) return { ok: false, error: "not_onboarded" };

  if (s.stage === "prologue") return prologueAction(s, action, ctx);
  if (s.stage === "bridge") return bridgeAction(s, action, ctx);
  return { ok: false, error: "adult_uses_turn_api" };
}

function prologueAction(s: Story, action: StoryAction, ctx: StoryCtx): StoryResult {
  const p = s.prologue;
  if (!p) return { ok: false, error: "no_prologue" };
  const age = prologueAgeMonths(p.month);

  if (action.type === "whatIf") {
    if (!s.lastBig) return { ok: false, error: "no_big_decision" };
    if (!s.whatIfSeen.includes(s.lastBig.cardId)) s.whatIfSeen.push(s.lastBig.cardId);
    return { ok: true, story: s };
  }

  // Phase C: a part offered 2 months ago and not played holds the month's end.
  if (action.type === "endMonth" && ctx.holdChapters !== false && holdingPart(s)) return { ok: false, error: "chapter_waiting" };

  if (action.type === "payday") {
    if (p.phase !== "payday") return { ok: false, error: "wrong_phase" };
    let income = ALLOWANCE;
    p.slip = null;
    if (p.hasJob) {
      p.slip = partTimeSlip(prologueHours(p.month, ctx.summerJob), ctx.pensionRate, ctx.nowIso);
      income += p.slip.net;
      addMilestone(s, "firstPay");
    }
    // The friend pays back (or not) the month after the loan, by seed.
    if (p.lent > 0 && ctx.draw("friendRepay") < 0.6) {
      income += p.lent;
      p.lent = 0;
    }
    const saved = Math.min(saveAmount(income, action.save), income);
    p.cash += income - saved;
    p.bank += saved;
    p.income = income;
    p.saved = saved;
    p.result = null;
    pushDecision(
      s,
      { key: `save:${p.month}`, label: "發薪日先存", choice: action.save === "none" ? "沒有先存" : action.save === "some" ? "先存三成" : "先存六成", safety: action.save === "none" ? -1 : action.save === "some" ? 1 : 2 },
      age,
    );
    p.phase = cardOf(p) ? "card" : "summary";
    return { ok: true, story: s };
  }

  if (action.type === "card") {
    if (p.phase !== "card") return { ok: false, error: "wrong_phase" };
    const card = cardOf(p);
    if (!card) return { ok: false, error: "no_card" };
    const o = card.options.find((x) => x.id === action.option);
    if (!o) return { ok: false, error: "unknown_option" };
    if (!affordable(p, o)) return { ok: false, error: "cannot_afford" };
    const before = structuredClone(p);
    s.prologue = applyOption(p, card, o);
    if (o.refusedScam) addMilestone(s, "scamRefused");
    pushDecision(s, { key: `card:${card.id}`, label: card.title, choice: o.label, safety: o.safety }, age);
    s.lastBig = card.big ? { cardId: card.id, chosen: o.id, before } : null;
    return { ok: true, story: s };
  }

  if (action.type === "endMonth") {
    if (p.phase !== "summary") return { ok: false, error: "wrong_phase" };
    const costs = monthlyCosts(p);
    const fromCash = Math.min(p.cash, costs);
    p.cash -= fromCash;
    p.bank = Math.max(p.bank - (costs - fromCash), 0);
    const endedAge = prologueAgeMonths(p.month);
    // Phase C: the parts this month's choices lead to open now, after its summary.
    openChapters(s, { stage: "prologue", month: p.month, slip: !!p.slip }, ctx.nowIso);
    // Birthday in June (the character turns 17, then 18 at graduation).
    if (prologueCalendarMonth(p.month) === 6) birthdayRecap(s, endedAge + 1, netWorthOfPrologue(p));
    p.month += 1;
    p.phase = "payday";
    p.slip = null;
    p.result = null;
    s.lastBig = null;
    if (p.month >= PROLOGUE_MONTHS) {
      const done = CHAPTERS.flatMap((c) => c.parts).filter((x) => x.trigger.stage === "prologue");
      if (done.every((x) => s.chapters[x.key]?.status === "done")) addMilestone(s, "chapterAll");
      s.stage = "bridge";
      s.bridge = { year: 0, path: null, cash: p.cash, bank: p.bank + p.lent, loan: 0, phase: "choose", lastYear: null };
      return { ok: true, story: s };
    }
    return { ok: true, story: s };
  }
  return { ok: false, error: "wrong_stage" };
}

// --- bridge: 18 to 22, a card a year -------------------------------------------------

export interface BridgeOption {
  id: string;
  label: string;
  /** Yearly money effect on the bank, 示意. */
  bank: number;
  safety: -2 | -1 | 0 | 1 | 2;
  result: string;
}

export interface BridgeCard {
  year: number;
  title: string;
  body: string;
  options: BridgeOption[];
}

/** 示意 yearly figures. University: 學費 and living are carried by family and 學貸 (學貸線 sets the real loan). */
export const BRIDGE = {
  /** Work path: living at home, contributing to the family, 示意. */
  workLivingMonthly: 12_000,
  /** University: part-time income a year, 示意. */
  uniPartTimeYear: 60_000,
  /** University: living costs not covered by family, a year, 示意. */
  uniLivingYear: 48_000,
  /** University: the yearly tuition loan if taken, 示意 (學貸線 shows real terms). */
  uniLoanYear: 50_000,
} as const;

export const BRIDGE_CARDS: BridgeCard[] = [
  {
    year: 0,
    title: "十八歲的第一個分期邀請",
    body: "手機店：新手機 0 利率分 24 期，每月 1,000。",
    options: [
      { id: "installment", label: "分期買新手機", bank: -24_000 / 2, safety: -1, result: "一年後還有 12 期沒繳完。" },
      { id: "keep", label: "舊手機還能用", bank: 0, safety: 1, result: "舊手機再撐一年。" },
      { id: "cash", label: "存夠了再買中階機", bank: -9_000, safety: 0, result: "存款買了一支 9,000 的。" },
    ],
  },
  {
    year: 1,
    title: "機車",
    body: "要不要買一台二手機車通勤？",
    options: [
      { id: "used", label: "二手 25,000", bank: -25_000, safety: 0, result: "通勤快很多，油錢和保養也算進來了。" },
      { id: "transit", label: "繼續搭公車捷運", bank: 0, safety: 1, result: "用通勤月票。" },
    ],
  },
  {
    year: 2,
    title: "朋友找你一起投資",
    body: "「穩賺月報酬 5%，我已經賺好幾個月了。」",
    options: [
      { id: "in", label: "投 20,000", bank: -20_000, safety: -2, result: "第三個月起就領不到了，本金也拿不回來。" },
      { id: "no", label: "不投", bank: 0, safety: 2, result: "保證高報酬的，通常保證的是別的事。" },
    ],
  },
  {
    year: 3,
    title: "畢業前的最後一年",
    body: "要不要先存一筆搬出去的錢？",
    options: [
      { id: "fund", label: "每月多存 2,000", bank: 24_000, safety: 2, result: "多了 24,000 的起步金。" },
      { id: "enjoy", label: "最後一年好好玩", bank: -10_000, safety: -1, result: "玩得很開心，存款少了一些。" },
    ],
  },
];

export function bridgeCard(year: number): BridgeCard | null {
  return BRIDGE_CARDS.find((c) => c.year === year) ?? null;
}

/** One bridge year's money before the card, 示意. */
export function bridgeYearMoney(path: "university" | "work", on?: PayDate): { income: number; spending: number; loan: number; note: string } {
  if (path === "work") {
    const income = bridgeMonthlyNet(on) * 12;
    const spending = BRIDGE.workLivingMonthly * 12;
    const min = minimumWage(on);
    return { income, spending, loan: 0, note: `全職，月薪 ${min.monthly.toLocaleString("en-US")}（${min.year} 年最低工資）` };
  }
  return { income: BRIDGE.uniPartTimeYear, spending: BRIDGE.uniLivingYear, loan: BRIDGE.uniLoanYear, note: "念大學，課餘打工" };
}

function bridgeAction(s: Story, action: StoryAction, ctx: StoryCtx): StoryResult {
  const b = s.bridge;
  if (!b) return { ok: false, error: "no_bridge" };
  const age = 18 * 12 + b.year * 12;
  if (action.type === "bridgePath") {
    if (b.phase !== "choose" || b.path) return { ok: false, error: "wrong_phase" };
    b.path = action.path;
    b.phase = "year";
    pushDecision(s, { key: "bridge:path", label: "十八歲之後", choice: action.path === "university" ? "念大學" : "去工作", safety: 0 }, age);
    openChapters(s, { stage: "bridge", year: b.year, path: b.path }, ctx.nowIso);
    return { ok: true, story: s };
  }
  // D9: a waiting bridge part holds the next year.
  if (ctx.holdChapters !== false && holdingPart(s)) return { ok: false, error: "chapter_waiting" };
  if (action.type === "bridgeYear") {
    if (b.phase !== "year" || !b.path) return { ok: false, error: "wrong_phase" };
    const card = bridgeCard(b.year);
    if (!card) return { ok: false, error: "no_card" };
    const o = card.options.find((x) => x.id === action.option);
    if (!o) return { ok: false, error: "unknown_option" };
    const m = bridgeYearMoney(b.path, ctx.nowIso);
    const saved = m.income - m.spending + o.bank;
    const nwStart = b.cash + b.bank - b.loan;
    b.bank = Math.max(b.bank + saved, 0);
    b.loan += m.loan;
    b.lastYear = { income: m.income, spending: m.spending - Math.min(o.bank, 0), saved, note: `${m.note}。${o.result}` };
    pushDecision(s, { key: `bridge:${b.year}`, label: card.title, choice: o.label, safety: o.safety }, age + 11);
    s.netWorthAtBirthday = nwStart;
    birthdayRecap(s, age + 12, b.cash + b.bank - b.loan);
    b.year += 1;
    if (b.year < 4) openChapters(s, { stage: "bridge", year: b.year, path: b.path }, ctx.nowIso);
    return { ok: true, story: s };
  }
  if (action.type === "startAdult") {
    if (b.year < 4) return { ok: false, error: "too_early" };
    s.stage = "adult";
    return { ok: true, story: s };
  }
  return { ok: false, error: "wrong_stage" };
}

// --- 如果當初 ------------------------------------------------------------------------

export interface WhatIfView {
  card: { id: string; title: string };
  real: { option: string; label: string; cash: number; bank: number; netWorth: number; monthly: number; result: string };
  others: { option: string; label: string; cash: number; bank: number; netWorth: number; monthly: number; result: string; affordable: boolean }[];
}

/**
 * Replay the last big month with each other choice from the copy taken before
 * it. Pure: nothing from the side branch is stored (the caller records only
 * that it was viewed).
 */
export function whatIf(s: Story): WhatIfView | null {
  if (!s.lastBig) return null;
  const card = findCard(s.lastBig.cardId);
  if (!card) return null;
  const before = s.lastBig.before;
  const run = (o: CardOption) => {
    const after = applyOption(before, card, o);
    return { option: o.id, label: o.label, cash: after.cash, bank: after.bank, netWorth: netWorthOfPrologue(after), monthly: monthlyCosts(after), result: o.result };
  };
  const chosen = card.options.find((o) => o.id === s.lastBig!.chosen);
  if (!chosen) return null;
  return {
    card: { id: card.id, title: card.title },
    real: run(chosen),
    others: card.options.filter((o) => o.id !== chosen.id).map((o) => ({ ...run(o), affordable: affordable(before, o) })),
  };
}

// --- chapters --------------------------------------------------------------------------

/** Mark a chapter part done and add to its skill. Returns whether the whole chapter is now done. */
export function finishPart(s: Story, key: string, skill: Skill, nowIso: string): boolean {
  const c = s.chapters[key];
  if (!c || c.status === "done") return false;
  c.status = "done";
  c.doneAt = nowIso;
  s.skills[skill] += 1;
  const slug = key.split(":")[0];
  const def = CHAPTERS.find((x) => x.slug === slug);
  return !!def && def.parts.every((p) => s.chapters[p.key]?.status === "done");
}

/** Skill level from chapter parts done (and a quick-question gain): one level each. */
export function skillLevel(xp: number): number {
  return 1 + xp;
}

// --- adult-stage bookkeeping ---------------------------------------------------------

export interface AdultSnapshot {
  turn: number;
  ageMonths: number;
  netWorth: number;
  efMonths: number;
  etfMonthly: number;
  cardRevolving: number;
  cardBalance: number;
  insured: boolean;
  housing: string;
}

/** Log the adult choices worth a recap, by comparing before and after one action. */
export function logAdultChoices(s: Story, before: AdultSnapshot, after: AdultSnapshot): void {
  const log = (key: string, label: string, choice: string, safety: Decision["safety"]) =>
    pushDecision(s, { key, label, choice, safety }, after.ageMonths);
  if (before.etfMonthly === 0 && after.etfMonthly > 0) {
    log(`dca:${after.turn}`, "投資", "開始定期定額", 1);
    if (!s.milestones.includes("dca")) s.milestones.push("dca");
  }
  if (before.cardRevolving === 0 && after.cardRevolving > 0) log(`revolve:${after.turn}`, "信用卡", "只繳最低，開始付循環利息", -2);
  if (before.cardBalance > 0 && after.cardBalance === 0) {
    log(`paid:${after.turn}`, "信用卡", "把卡費繳清", 1);
    if (before.cardRevolving > 0 && !s.milestones.includes("debtFree")) s.milestones.push("debtFree");
  }
  if (!before.insured && after.insured) log(`ins:${after.turn}`, "保險", "買了保險", 1);
  if (before.housing !== after.housing) log(`move:${after.turn}`, "住的地方", after.housing === "family" ? "住家裡" : "搬出去住", 0);
  if (before.efMonths < 3 && after.efMonths >= 3 && !s.milestones.includes("ef3")) s.milestones.push("ef3");
}

/** At an adult birthday (every 12 turns from the start, July at 22): the recap. */
export function adultBirthday(s: Story, after: AdultSnapshot, beforeTurn: number): void {
  if (after.turn > beforeTurn && after.turn % 12 === 0 && after.turn > 0) birthdayRecap(s, after.ageMonths, after.netWorth);
}
