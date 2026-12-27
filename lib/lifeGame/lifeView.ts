/**
 * What the 人生 screens show, worked out on the server from the full save.
 * The browser renders this; it never recomputes money, and it never sees a
 * card option's `safety` (choices are not scored on screen) or the seed.
 */

import { LINES } from "@/lib/lines";
import { getModule } from "@/lib/modules";
import type { Mood } from "@/lib/avatar";
import { CHAPTER_PARTS, CHAPTERS, partOf, SKILL_LABEL, type ChapterPart, type Skill, type Trigger } from "./chapters";
import type { GameContext } from "./engine";
import { ALLOWANCE, cardBody, PART_TIME, PROLOGUE_MONTHS, type PrologueCard } from "./prologueCards";
import { cardBalance, efMonths, netWorth, stressLevel } from "./stats";
import {
  affordable,
  ageYears,
  bridgeCard,
  bridgeYearMoney,
  cardOf,
  MILESTONES,
  monthlyCosts,
  partTimeSlip,
  prologueHours,
  saveAmount,
  prologueAgeMonths,
  prologueCalendarMonth,
  schoolYearLabel,
  skillLevel,
  holdingPart,
  waitingParts,
  whatIf,
  type MilestoneId,
  type PhoneAppId,
  type PrologueSlip,
  type Recap,
  type Story,
  type WhatIfView,
} from "./story";
import type { LifeState } from "./types";
import { turnView } from "./view";
import { guestCanAct } from "./guest";
import { careLine } from "@/lib/audience";

/** Where a guest saves their life: sign-up, then back to /life, which carries it over. */
export const GUEST_SIGNUP_HREF = "/signup?next=/life";

export interface MoneyFacts {
  cash: number;
  savings: number;
  debt: number;
  /** Months of spending the savings would cover; null in high school (no bills of their own yet). */
  efMonths: number | null;
  invested: number;
  credit: CreditReport;
}

/** Read like a 聯徵 report: cards, late payments, what is owed. */
export interface CreditReport {
  summary: string;
  cards: number;
  late: boolean;
  revolving: boolean;
  owed: number;
  installments: number;
  studentLoan: number;
}

export interface PhoneNoticeView {
  id: string;
  app: PhoneAppId;
  from: string | null;
  title: string;
  body: string;
  when: string;
  href: string | null;
}

export interface CardView {
  id: string;
  app: PhoneAppId;
  from: string | null;
  title: string;
  body: string;
  options: { id: string; label: string; cash: number; bank: number; affordable: boolean }[];
}

export type MainStep =
  | { kind: "onboard"; label: string; href: string }
  | { kind: "chapter"; label: string; href: string; key: string }
  | { kind: "payday"; label: string }
  | { kind: "card"; label: string }
  | { kind: "summary"; label: string }
  | { kind: "bridgePath"; label: string }
  | { kind: "bridgeYear"; label: string }
  | { kind: "startAdult"; label: string }
  | { kind: "adult"; label: string; href: string }
  /** A guest at the end of month 1: save the life to go on. */
  | { kind: "signup"; label: string; href: string };

/**
 * Phase C: a chapter part offered after the decision it is about, while the
 * month goes on. `recap`: the student already did its unit in 課程, so the
 * part is a 30-second recap with 「繼續」 instead of the unit.
 */
export interface OfferView {
  key: string;
  href: string;
  /** The line's name, or 手機裡的訊息 for 詐騙線 (never announced). */
  from: string;
  color: string;
  moment: string;
  /** 「你剛剛選了「599 比較爽」。」 when the part follows a decision the student made. */
  said: string | null;
  /** One line tying what just happened to the lesson. */
  line: string | null;
  recap: { lesson: string } | null;
  /** The part holds this month's end (or the next payday) if it is still not played. */
  holdsSoon: boolean;
}

export interface RouteStop {
  slug: string;
  name: string;
  color: string;
  status: "done" | "open" | "locked";
  parts: number;
  partsDone: number;
}

/** One birthday on the home's birthday line: the year it closed (story.recaps). */
export interface YearView {
  age: number;
  /** Net worth at this birthday minus at the one before. */
  change: number;
  netWorthStart: number;
  netWorthEnd: number;
  best: string | null;
  worst: string | null;
}

/** A decision already made, newest first: faded rows under the 通知. */
export interface RecentDecision {
  label: string;
  choice: string;
  age: number;
}

/** A chapter part that hasn't opened yet, for the home's 之後 line. */
export interface UpcomingPart {
  key: string;
  /** When it comes: 高三, 大三, 工作第二年, 出社會. */
  when: string;
  line: string;
  moment: string;
}

export interface LifeView {
  stage: Story["stage"];
  ageYears: number;
  /** 高二 · 9 月, 大一, 第 3 個月. */
  timeLabel: string;
  /** Where they live, in words (the room art is not in the kit yet). */
  place: string;
  mood: Mood;
  money: MoneyFacts;
  skills: { id: Skill; label: string; level: number }[];
  milestones: { id: MilestoneId; label: string }[];
  main: MainStep;
  /** Phase C: the waiting part offered on the home (null for a guest or when it holds the month). */
  offer: OfferView | null;
  /** Phase C: a part that waited 2 months now holds the month: 「先把『…』這段過完，下個月才會來」. */
  hold: string | null;
  phone: PhoneNoticeView[];
  route: RouteStop[];
  prologue: {
    month: number;
    months: number;
    phase: "payday" | "card" | "summary";
    hasJob: boolean;
    slip: PrologueSlip | null;
    income: number;
    saved: number;
    monthlyCosts: number;
    result: string | null;
    card: CardView | null;
    /** Payday before it happens: 零用錢, the slip to expect, what each save-first choice puts away. */
    preview: { allowance: number; slip: PrologueSlip | null; income: number; save: { none: number; some: number; most: number } };
  } | null;
  bridge: {
    year: number;
    path: "university" | "work" | null;
    card: CardView | null;
    yearMoney: { income: number; spending: number; loan: number; note: string } | null;
    lastYear: { income: number; spending: number; saved: number; note: string } | null;
  } | null;
  whatIf: WhatIfView | null;
  recap: Recap | null;
  /** Every birthday so far, oldest first. */
  years: YearView[];
  /** The last three decisions, newest first. */
  recent: RecentDecision[];
  /** The next two chapter parts still to open, in the order the life reaches them. */
  upcoming: UpcomingPart[];
  /** 要看一下畫面怎麼看嗎？: once, after the first month's summary (user-flow C4). */
  tourOffer: boolean;
}

const ZERO_CREDIT: CreditReport = { summary: "還沒有信用紀錄", cards: 0, late: false, revolving: false, owed: 0, installments: 0, studentLoan: 0 };

function cardView(c: PrologueCard, p: NonNullable<Story["prologue"]>): CardView {
  return {
    id: c.id,
    app: c.app,
    from: c.from ?? null,
    title: c.title,
    body: cardBody(c),
    options: c.options.map((o) => ({ id: o.id, label: o.label, cash: o.cash, bank: o.bank ?? 0, affordable: affordable(p, o) })),
  };
}

function placeFor(state: LifeState, story: Story): string {
  if (story.stage === "prologue") return careLine("家裡，你的房間", "你的房間");
  if (story.stage === "bridge") {
    if (story.bridge?.path === "university") return story.chapters["zuwu:1"] ? "學校附近的雅房" : "學校宿舍";
    return "家裡";
  }
  return state.housing === "family" ? "家裡" : state.housing === "shared" ? "合租的雅房" : "自己租的套房";
}

/**
 * The route. A part whose unit is already done in 課程 counts as done here
 * too (Phase C), so /map and /life agree; its moment still brings a recap.
 */
export function routeFor(story: Story, stationsDone: ReadonlySet<number>): RouteStop[] {
  return CHAPTERS.map((c) => {
    const line = LINES.find((l) => l.slug === c.slug)!;
    const partsDone = c.parts.filter((p) => story.chapters[p.key]?.status === "done" || stationsDone.has(p.station)).length;
    const anyOpen = c.parts.some((p) => story.chapters[p.key] && story.chapters[p.key].status !== "done");
    const status: RouteStop["status"] = partsDone === c.parts.length ? "done" : anyOpen || partsDone > 0 ? "open" : "locked";
    // 詐騙線 is never announced: on the map it is the phone's messages until it is done.
    const name = c.hidden && status !== "done" ? "手機裡的訊息" : line.name;
    return { slug: c.slug, name, color: line.color, status, parts: c.parts.length, partsDone };
  });
}

function offerFor(part: ChapterPart, story: Story, stationsDone: ReadonlySet<number>, holdsSoon: boolean): OfferView {
  const def = CHAPTERS.find((c) => c.slug === part.slug)!;
  const line = LINES.find((l) => l.slug === part.slug)!;
  const d = part.follows ? [...story.decisions].reverse().find((x) => x.key === part.follows) : undefined;
  const noJob = part.offerNoJob && story.prologue && !story.prologue.hasJob;
  return {
    key: part.key,
    href: `/life/chapter/${encodeURIComponent(part.key)}`,
    from: def.hidden ? "手機裡的訊息" : line.name,
    color: line.color,
    moment: part.moment,
    said: d ? `你剛剛選了「${d.choice}」。` : null,
    line: (noJob ? part.offerNoJob : part.offer) ?? null,
    recap: stationsDone.has(part.station) ? { lesson: getModule(part.station)?.subtitle ?? part.lead } : null,
    holdsSoon,
  };
}

function nextChapter(story: Story): { key: string; label: string } | null {
  const waiting = waitingParts(story).filter((p) => p.trigger.stage === story.stage && !CHAPTERS.find((c) => c.slug === p.slug)?.optional);
  const first = waiting[0];
  if (!first) return null;
  const def = CHAPTERS.find((c) => c.slug === first.slug)!;
  return { key: first.key, label: def.hidden ? "看手機" : first.moment };
}

export function yearsOf(story: Story): YearView[] {
  return story.recaps.map((r) => ({
    age: r.age,
    change: r.netWorthEnd - r.netWorthStart,
    netWorthStart: r.netWorthStart,
    netWorthEnd: r.netWorthEnd,
    best: r.best,
    worst: r.worst,
  }));
}

export function recentOf(story: Story): RecentDecision[] {
  return story.decisions
    .slice(-3)
    .reverse()
    .map((d) => ({ label: d.label, choice: d.choice, age: ageYears(d.ageMonths) }));
}

const STAGE_ORDER = { prologue: 0, bridge: 1, adult: 2 } as const;
const BRIDGE_YEAR = { university: ["大一", "大二", "大三", "大四"], work: ["工作第一年", "工作第二年", "工作第三年", "工作第四年"] } as const;

/** Where a trigger sits in the life, for sorting; null when it can't come any more. */
function triggerRank(t: Trigger, story: Story): number | null {
  const here = STAGE_ORDER[story.stage];
  if (STAGE_ORDER[t.stage] < here) return null; // a stage that's over: its parts stay in 課程
  if (t.stage === "prologue") return t.month;
  if (t.stage === "bridge") {
    const path = story.bridge?.path ?? null;
    if (t.path && path && t.path !== path) return null;
    if (t.path && !path) return null;
    return 100 + t.year;
  }
  if ("turn" in t) return 200 + t.turn;
  if (t.when === "efReady") return 900;
  return null; // optional offers are not on the way
}

function triggerWhen(t: Trigger, story: Story): string {
  if (t.stage === "prologue") return schoolYearLabel(t.month);
  if (t.stage === "bridge") {
    const path = story.bridge?.path;
    return path ? BRIDGE_YEAR[path][t.year] ?? "十八歲以後" : `${18 + t.year} 歲`;
  }
  if (story.stage !== "adult") return "出社會";
  // in working life: the month it opens (an adult part opens once s.turn reaches its turn: 第 turn+1 個月)
  return "turn" in t ? `第 ${t.turn + 1} 個月` : "預備金滿三個月";
}

/**
 * The next two parts the life will open, after the one on the main step.
 * 詐騙線 is never announced and an optional chapter is never on the way.
 */
export function upcomingOf(story: Story): UpcomingPart[] {
  return CHAPTER_PARTS.filter((p) => !story.chapters[p.key])
    .map((p) => ({ p, def: CHAPTERS.find((c) => c.slug === p.slug)!, rank: triggerRank(p.trigger, story) }))
    .filter((x): x is typeof x & { rank: number } => x.rank !== null && !x.def.hidden && !x.def.optional)
    .sort((a, b) => a.rank - b.rank || a.p.part - b.p.part)
    .slice(0, 2)
    .map(({ p }) => ({ key: p.key, when: triggerWhen(p.trigger, story), line: LINES.find((l) => l.slug === p.slug)!.name, moment: p.moment }));
}

export function lifeView(state: LifeState, ctx: GameContext, story: Story, opts: { guest?: boolean; stationsDone?: ReadonlySet<number> } = {}): LifeView {
  const guest = !!opts.guest;
  const stationsDone = opts.stationsDone ?? new Set<number>();
  const phone: PhoneNoticeView[] = [];
  // Phase C: a waiting part is offered while the month goes on; it takes the
  // main step only once it holds the month (2 months in the prologue and
  // adult life, the next year in the bridge, D9). A guest's chapters wait
  // on the phone for after sign-up.
  const waiting = guest ? null : nextChapter(story);
  const holding = guest || !story.onboarded ? null : holdingPart(story, state.turn);
  const holdNow =
    holding &&
    (story.stage === "bridge" || story.stage === "adult" || (story.stage === "prologue" && story.prologue?.phase === "summary"))
      ? holding
      : null;
  const chapter = holdNow ? { key: holdNow.key, label: CHAPTERS.find((c) => c.slug === holdNow.slug)?.hidden ? "看手機" : holdNow.moment } : null;
  const hold = holdNow ? `先把「${holdNow.moment}」這段過完，${story.stage === "bridge" ? "下一年" : "下個月"}才會來。` : null;
  const offerPart = !chapter && waiting ? partOf(waiting.key) : undefined;
  const offer = offerPart ? offerFor(offerPart, story, stationsDone, holding?.key === offerPart.key) : null;
  const chapterHref = (key: string) => (guest ? GUEST_SIGNUP_HREF : `/life/chapter/${encodeURIComponent(key)}`);
  if (guest && !guestCanAct(story)) {
    phone.push({ id: "signup", app: "school", from: "錢途", title: "存下這個人生", body: "建一個帳號，這兩個月的選擇都會跟著你。", when: "現在", href: GUEST_SIGNUP_HREF });
  }
  for (const p of waitingParts(story)) {
    const def = CHAPTERS.find((c) => c.slug === p.slug)!;
    phone.push({
      id: `ch:${p.key}`,
      app: def.hidden ? "chat" : "school",
      from: def.hidden ? "陌生訊息" : null,
      title: p.moment,
      body: guest ? "存下這個人生之後開始。" : p.lead,
      when: "現在",
      href: chapterHref(p.key),
    });
  }

  // A3 (2026-12-06): while a part holds this stage's month, the server refuses
  // every month step (chapter_waiting), so no notice may open one: the
  // month's notices open the waiting chapter instead.
  const held = story.onboarded && story.stage !== "adult" && chapter !== null;
  const monthHref = held ? chapterHref(chapter.key) : null;

  let money: MoneyFacts;
  let mood: Mood = "calm";
  let timeLabel = "";
  let main: MainStep;
  let prologue: LifeView["prologue"] = null;
  let bridge: LifeView["bridge"] = null;
  let age = 16;

  if (!story.onboarded) {
    main = { kind: "onboard", label: "開始", href: "/life/start" };
  } else if (chapter) {
    main = { kind: "chapter", label: chapter.label, href: chapterHref(chapter.key), key: chapter.key };
  } else {
    main = { kind: "payday", label: "下個月" };
  }

  if (story.stage === "prologue" && story.prologue) {
    const p = story.prologue;
    const card = p.phase === "card" ? cardOf(p) : null;
    const costs = monthlyCosts(p);
    age = ageYears(prologueAgeMonths(p.month));
    timeLabel = `${schoolYearLabel(p.month)} · ${prologueCalendarMonth(p.month)} 月`;
    money = { cash: p.cash, savings: p.bank, debt: 0, efMonths: null, invested: 0, credit: ZERO_CREDIT };
    if (p.cash + p.bank < 1_000) mood = "stressed";
    else if (p.cash < costs) mood = "tense";
    if (guest && !guestCanAct(story)) {
      main = { kind: "signup", label: "存下這個人生", href: GUEST_SIGNUP_HREF };
    } else if (story.onboarded && !chapter) {
      main =
        p.phase === "payday"
          ? { kind: "payday", label: p.hasJob ? "領薪水" : "這個月開始" }
          : p.phase === "card"
            ? { kind: "card", label: "看訊息" }
            : { kind: "summary", label: p.month + 1 >= PROLOGUE_MONTHS ? "畢業" : "結算這個月" };
    }
    if (p.phase === "payday" && story.onboarded) {
      phone.push({ id: "pay", app: "bank", from: null, title: p.hasJob ? "薪水和零用錢" : "零用錢", body: p.hasJob ? careLine("週末飲料店的薪水和家裡給的零用錢。", "週末飲料店的薪水和這個月的零用錢。") : careLine("家裡給的零用錢。", "這個月的零用錢。"), when: "今天", href: monthHref });
    }
    if (card) phone.push({ id: `card:${card.id}`, app: card.app, from: card.from ?? null, title: card.title, body: cardBody(card), when: "剛剛", href: monthHref });
    prologue = {
      month: p.month,
      months: PROLOGUE_MONTHS,
      phase: p.phase,
      hasJob: p.hasJob,
      slip: p.slip,
      income: p.income,
      saved: p.saved,
      monthlyCosts: costs,
      result: p.result,
      card: card ? cardView(card, p) : null,
      preview: (() => {
        const slip = p.hasJob ? partTimeSlip(prologueHours(p.month, story.chapters["zhiya:1"]?.status === "done"), state.pension.rate) : null;
        const income = ALLOWANCE + (slip?.net ?? 0);
        return { allowance: ALLOWANCE, slip, income, save: { none: 0, some: saveAmount(income, "some"), most: saveAmount(income, "most") } };
      })(),
    };
  } else if (story.stage === "bridge" && story.bridge) {
    const b = story.bridge;
    age = 18 + b.year;
    const labels = b.path === "university" ? ["大一", "大二", "大三", "大四"] : ["工作第一年", "工作第二年", "工作第三年", "工作第四年"];
    timeLabel = b.path ? (labels[b.year] ?? "畢業") : "十八歲";
    money = {
      cash: b.cash,
      savings: b.bank,
      debt: b.loan,
      efMonths: null,
      invested: 0,
      credit: { ...ZERO_CREDIT, summary: b.loan > 0 ? "有學貸，按時繳就是好紀錄" : "還沒有信用紀錄", studentLoan: b.loan },
    };
    const card = b.path && b.year < 4 ? bridgeCard(b.year) : null;
    bridge = {
      year: b.year,
      path: b.path,
      card: card
        ? { id: `bridge${b.year}`, app: "chat", from: null, title: card.title, body: card.body, options: card.options.map((o) => ({ id: o.id, label: o.label, cash: 0, bank: o.bank, affordable: true })) }
        : null,
      yearMoney: b.path ? bridgeYearMoney(b.path) : null,
      lastYear: b.lastYear,
    };
    if (story.onboarded && !chapter) {
      main = !b.path
        ? { kind: "bridgePath", label: "選一條路" }
        : b.year >= 4
          ? { kind: "startAdult", label: "開始工作" }
          : { kind: "bridgeYear", label: "過這一年" };
    }
    if (card) phone.push({ id: `bridge:${b.year}`, app: "chat", from: null, title: card.title, body: card.body, when: "這一年", href: monthHref });
  } else {
    const v = turnView(state, ctx);
    const nw = netWorth(state);
    age = ageYears(state.ageMonths);
    timeLabel = `第 ${v.monthNumber} 個月 · ${v.calendarMonth} 月`;
    const card = cardBalance(state);
    const installments = state.debts.installments.length;
    const late = state.debts.card.everMissed || state.debts.overdueBills > 0;
    money = {
      cash: nw.cash,
      savings: v.totals.savings,
      debt: v.totals.debt,
      // Phase E (E2): the emergency fund means something once rent is yours.
      efMonths: state.housing === "family" ? null : efMonths(state, { studentLoanMonthly: ctx.studentLoanMonthly }),
      invested: v.totals.invest,
      credit: {
        summary: late ? "有遲繳紀錄" : state.debts.card.everRevolved ? "有循環信用紀錄" : "按時繳款，紀錄良好",
        cards: 1,
        late,
        revolving: v.card.revolving > 0,
        owed: card,
        installments,
        studentLoan: ctx.studentLoanMonthly ?? 0,
      },
    };
    const level = stressLevel(state.stats.stress);
    mood = level === "low" ? "calm" : level === "mid" ? "tense" : "stressed";
    if (story.onboarded && !chapter) main = { kind: "adult", label: "下個月", href: "/turn" };
  }

  const recap = story.recaps.find((r) => !r.seen) ?? null;
  const wi = story.lastBig && !story.whatIfSeen.includes(story.lastBig.cardId) ? whatIf(story) : null;
  return {
    stage: story.stage,
    ageYears: age,
    timeLabel,
    place: placeFor(state, story),
    mood,
    money,
    skills: (Object.keys(SKILL_LABEL) as Skill[]).map((id) => ({ id, label: SKILL_LABEL[id], level: skillLevel(story.skills[id]) })),
    milestones: story.milestones.filter((m): m is MilestoneId => m in MILESTONES).map((id) => ({ id, label: MILESTONES[id].label })),
    main,
    offer,
    hold,
    phone,
    route: routeFor(story, stationsDone),
    prologue,
    bridge,
    whatIf: wi,
    recap,
    years: yearsOf(story),
    recent: recentOf(story),
    upcoming: upcomingOf(story),
    tourOffer: tourOfferDue(story),
  };
}

/** The tour offer is due once the first month's summary is closed, until it is answered. */
export function tourOfferDue(story: Story): boolean {
  if (!story.onboarded || story.tourOffered) return false;
  return story.stage !== "prologue" || (story.prologue?.month ?? 0) >= 1;
}

/** A chapter part for its page. */
export const EMPLOYER = PART_TIME.employer;

export function chapterLabel(key: string): { name: string; color: string } | null {
  const part = partOf(key);
  if (!part) return null;
  const line = LINES.find((l) => l.slug === part.slug)!;
  const def = CHAPTERS.find((c) => c.slug === part.slug)!;
  return { name: def.hidden ? "手機裡的訊息" : line.name, color: line.color };
}
