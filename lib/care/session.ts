/**
 * The care pilot's session (docs/care-pilot.md section 4). Pure: the steps,
 * the five before/after questions, the game sets, the nickname rule and the
 * 社工's summary, so each is tested without a database or a browser.
 *
 * A session is a code the 社工 reads out. A player is a nickname and their
 * answers; nothing else about them exists (4.4).
 */
import { line, type Audience } from "@/lib/audience";
import { GROUP_NAME_BANNED } from "@/lib/groups/rules";
import { PRE_POST_QUESTIONS } from "@/lib/prePostQuestions";
import { FRAUD_CARDS, type FraudCard } from "@/lib/sims/fraud";
import { LEASE_CLAUSES, type LeaseClause } from "@/lib/sims/leaseContract";
import type { LineSlug } from "@/lib/lines";

export type { Audience } from "@/lib/audience";

/** Every screen of a session, in order. `end` is the result. */
export const STEPS = ["pre", "fraud", "payslip", "lease", "month", "post", "end"] as const;
export type CareStep = (typeof STEPS)[number];
export const GAME_STEPS = ["fraud", "payslip", "lease", "month"] as const;
export type GameStep = (typeof GAME_STEPS)[number];

export const STEP_NAME: Record<CareStep, string> = {
  pre: "開始前",
  fraud: "詐騙",
  payslip: "薪資單",
  lease: "租約",
  month: "第一個月",
  post: "結束前",
  end: "結果",
};

export function stepIndex(step: CareStep): number {
  return STEPS.indexOf(step);
}

export function isStep(x: unknown): x is CareStep {
  return typeof x === "string" && (STEPS as readonly string[]).includes(x);
}

/** The one playlist for now (4.1). */
export const PLAYLISTS = { first: "第一次自己管錢" } as const;
export type PlaylistId = keyof typeof PLAYLISTS;

/** The 社工's choice (4.1). 自立準備 sets the care audience; the word never reaches a player. */
export const AUDIENCE_LABEL: Record<Audience, string> = { default: "一般", care: "自立準備" };

// --- before and after -------------------------------------------------------

/**
 * The five questions, asked the same at the start and the end (4.4): one per
 * game, plus 人頭帳戶. From lib/prePostQuestions.ts, ids fixed here.
 */
export const CHECK_IDS: { line: LineSlug; id: string }[] = [
  { line: "zhapian", id: "pp-zhapian-4" }, // 詐騙
  { line: "zhapian", id: "pp-zhapian-2" }, // 人頭帳戶
  { line: "baoxian", id: "pp-baoxian-2" }, // 薪資單: 勞保 and 勞退
  { line: "zuwu", id: "pp-zuwu-1" }, // 租約: 押金
  { line: "xuedai", id: "pp-xuedai-4" }, // 第一個月: the job offer
];

export interface CheckQuestion {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

/** The five questions as this audience reads them (care lines applied). */
export function checkQuestions(audience: Audience): CheckQuestion[] {
  return CHECK_IDS.map(({ line: slug, id }) => {
    const q = PRE_POST_QUESTIONS[slug]?.find((x) => x.id === id);
    if (!q) throw new Error(`care check question ${id} is missing from ${slug}`);
    const t = (s: string) => line(s, audience) ?? s;
    return { id, q: t(q.q), options: q.options.map(t), answer: q.answer, explain: t(q.explain) };
  });
}

export const CHECK_COUNT = CHECK_IDS.length;
/** An answer not given yet. */
export const NO_ANSWER = -1;

/** How many of the answers are right. */
export function correctCount(answers: readonly number[] | null | undefined): number {
  if (!answers) return 0;
  const qs = checkQuestions("default");
  return qs.filter((q, i) => answers[i] === q.answer).length;
}

/** A round's answers as stored: exactly five indexes, each a real option or NO_ANSWER. */
export function cleanAnswers(input: unknown): number[] | null {
  if (!Array.isArray(input) || input.length !== CHECK_COUNT) return null;
  const qs = checkQuestions("default");
  const out: number[] = [];
  for (let i = 0; i < CHECK_COUNT; i++) {
    const a = input[i];
    if (!Number.isInteger(a) || a < NO_ANSWER || a >= qs[i].options.length) return null;
    out.push(a);
  }
  return out;
}

// --- the games -----------------------------------------------------------------

/**
 * Six scam game cards for the session (4.3): three scams and three normal
 * messages, with the job that wants your account (c8) and the 假檢警 call (c21).
 * No clock in the session.
 */
export const FRAUD_IDS = ["c2", "c8", "c4", "c21", "c7", "c6"] as const;

export function fraudCards(audience: Audience): FraudCard[] {
  return FRAUD_IDS.map((id) => {
    const c = FRAUD_CARDS.find((x) => x.id === id);
    if (!c) throw new Error(`fraud card ${id} is missing`);
    const t = (s: string) => line(s, audience) ?? s;
    return { ...c, sender: t(c.sender), text: t(c.text), explain: t(c.explain), consequence: c.consequence ? t(c.consequence) : undefined };
  });
}

/** Four clauses of the lease; one breaks the 押金 rule (c3, whose explain cites it). */
export const LEASE_IDS = ["c1", "c2", "c3", "c9"] as const;
export const LEASE_BAD = "c3";

export function leaseClauses(): LeaseClause[] {
  return LEASE_IDS.map((id) => {
    const c = LEASE_CLAUSES.find((x) => x.id === id);
    if (!c) throw new Error(`lease clause ${id} is missing`);
    return c;
  });
}

// --- nicknames ---------------------------------------------------------------

export const NICKNAME_MAX = 8;
export type NicknameProblem = "empty" | "long" | "word";
export const NICKNAME_COPY: Record<NicknameProblem, string> = {
  empty: "先取一個暱稱。",
  long: `暱稱最多 ${NICKNAME_MAX} 個字。`,
  word: "換一個暱稱。",
};

/** 1 to 8 characters, no word from the site's name filter (lib/groups/rules.ts). */
export function cleanNickname(input: unknown): { ok: true; nickname: string } | { ok: false; problem: NicknameProblem } {
  const nickname = typeof input === "string" ? input.normalize("NFKC").replace(/\s+/g, " ").trim() : "";
  if (!nickname) return { ok: false, problem: "empty" };
  if ([...nickname].length > NICKNAME_MAX) return { ok: false, problem: "long" };
  const flat = nickname.toLowerCase().replace(/[\s._\-]/g, "");
  if (GROUP_NAME_BANNED.some((w) => flat.includes(w))) return { ok: false, problem: "word" };
  return { ok: true, nickname };
}

/** Two nicknames are the same player when they match ignoring case and spaces. */
export const sameNickname = (a: string, b: string) => a.normalize("NFKC").replace(/\s+/g, "").toLowerCase() === b.normalize("NFKC").replace(/\s+/g, "").toLowerCase();

// --- the 社工's view ----------------------------------------------------------

/** Below this many players the view shows counts only (4.6). */
export const MIN_FOR_AVERAGES = 5;

export interface PlayerRow {
  step: CareStep;
  pre: number[] | null;
  post: number[] | null;
}

export interface SessionSummary {
  joined: number;
  /** How many reached each step or went past it. */
  reached: Record<CareStep, number>;
  /** Per question, percent right in each round; null when hidden or nobody answered. */
  questions: { q: string; pre: number | null; post: number | null }[];
  /** Mean right answers out of five, each round; null when hidden. */
  preMean: number | null;
  postMean: number | null;
  averagesHidden: boolean;
  /** 這是什麼意思？ taps per step, most first. */
  help: { step: CareStep; taps: number }[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function summarize(players: PlayerRow[], helpSteps: string[]): SessionSummary {
  const joined = players.length;
  const reached = Object.fromEntries(STEPS.map((s) => [s, players.filter((p) => stepIndex(p.step) >= stepIndex(s)).length])) as Record<CareStep, number>;
  const hidden = joined < MIN_FOR_AVERAGES;
  const qs = checkQuestions("default");
  const pct = (rows: (number[] | null)[], i: number) => {
    const answered = rows.filter((r): r is number[] => !!r);
    return answered.length ? Math.round((answered.filter((r) => r[i] === qs[i].answer).length / answered.length) * 100) : null;
  };
  const mean = (rows: (number[] | null)[]) => {
    const answered = rows.filter((r): r is number[] => !!r);
    return answered.length ? round1(answered.reduce((s, r) => s + correctCount(r), 0) / answered.length) : null;
  };
  const pres = players.map((p) => p.pre);
  const posts = players.map((p) => p.post);
  const counts = new Map<CareStep, number>();
  for (const s of helpSteps) if (isStep(s)) counts.set(s, (counts.get(s) ?? 0) + 1);
  return {
    joined,
    reached,
    questions: qs.map((q, i) => ({ q: q.q, pre: hidden ? null : pct(pres, i), post: hidden ? null : pct(posts, i) })),
    preMean: hidden ? null : mean(pres),
    postMean: hidden ? null : mean(posts),
    averagesHidden: hidden,
    help: [...counts].map(([step, taps]) => ({ step, taps })).sort((a, b) => b.taps - a.taps),
  };
}

/** Money with its sign, as the site writes it: +NT$3,000 / −NT$399. */
export function signedNT(n: number): string {
  const v = Math.round(Math.abs(n)).toLocaleString("en-US");
  return `${n < 0 ? "−" : "+"}NT$${v}`;
}

export const nt = (n: number) => `NT$${Math.round(n).toLocaleString("en-US")}`;
