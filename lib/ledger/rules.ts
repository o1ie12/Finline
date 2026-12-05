/**
 * The score ledger's rules (docs/plan-groups.md, migration 30). Pure, so the
 * tests can reach every boundary; lib/ledger/server.ts does the writes.
 *
 * v1 scores one thing: stations cleared cleanly on the first try. 徽章 are
 * recorded and shown, never scored. Pre/post tests never touch any of this.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { taipeiDay } from "@/lib/streak";

/** A clean clear needs at least this long on the station per scored step. */
export const MIN_MS_PER_STEP = 20_000;
/** Counted clears per Asia/Taipei day; more are recorded with counts=false. */
export const DAILY_COUNTED_CLEARS = 3;
/** One 重新開始 per this many days. */
export const RESET_COOLDOWN_DAYS = 7;
/** A step is right only at full credit (the review folder's FULL). */
export const FULL_CREDIT = 1 - 1e-9;

// --- Taipei calendar -----------------------------------------------------------

export { taipeiDay };

/** The Asia/Taipei Monday of the week `at` falls in, as YYYY-MM-DD. */
export function taipeiWeekStart(at: Date): string {
  const day = new Date(`${taipeiDay(at)}T00:00:00Z`);
  const isoDow = day.getUTCDay() === 0 ? 7 : day.getUTCDay();
  day.setUTCDate(day.getUTCDate() - (isoDow - 1));
  return day.toISOString().slice(0, 10);
}

// --- 徽章 -----------------------------------------------------------------------

export type Rarity = "common" | "uncommon" | "legendary";

export interface Badge {
  id: string;
  label: string;
  rarity: Rarity;
  /** The icon name, as MILESTONES names them (the badge card maps it to an icon). */
  icon: string;
  /** What earns it, for the 徽章 page and the share card. */
  how: string;
}

/** v1 徽章. The ids of life badges are the milestone ids they come from. */
export const BADGES: readonly Badge[] = [
  { id: "scamRefused", label: "不上鉤", rarity: "common", icon: "shield", how: "在人生裡拒絕了一次詐騙" },
  { id: "dca", label: "開始定期定額", rarity: "common", icon: "chart", how: "在人生裡開始定期定額" },
  { id: "ef3", label: "三個月的底氣", rarity: "uncommon", icon: "lifebuoy", how: "存到三個月的緊急預備金" },
  { id: "debtFree", label: "零卡債", rarity: "uncommon", icon: "check", how: "把循環中的卡債還清" },
  { id: "chapterAll", label: "高中篇畢業", rarity: "uncommon", icon: "medal", how: "人生的高中篇全部完成" },
  { id: "allLines", label: "錢途全通", rarity: "legendary", icon: "route", how: "每一條課程線都完成" },
];

export const ALL_LINES_BADGE = "allLines";

export function badgeById(id: string): Badge | undefined {
  return BADGES.find((b) => b.id === id);
}

/** The 徽章 a solo-life save gained: milestones in `after` but not `before` that are badges. */
export function gainedBadges(before: readonly string[] | undefined, after: readonly string[] | undefined): string[] {
  const had = new Set(before ?? []);
  return [...new Set(after ?? [])].filter((m) => !had.has(m) && m !== ALL_LINES_BADGE && badgeById(m) !== undefined);
}

/** Every course line is in the student's completions. */
export function allLinesDone(completed: Iterable<string>, lineSlugs: readonly string[]): boolean {
  const done = new Set(completed);
  return lineSlugs.length > 0 && lineSlugs.every((s) => done.has(s));
}

// --- clean first try ------------------------------------------------------------

/**
 * Every scored step was right the first time it was answered: its first
 * recorded answer (from a check) if there is one, else the submitted answer.
 */
export function cleanFirstTry(
  scored: readonly { stepId: string; credit: number }[],
  firstAnswers: ReadonlyMap<string, boolean>,
): boolean {
  if (!scored.length) return false;
  return scored.every((s) => firstAnswers.get(s.stepId) ?? s.credit >= FULL_CREDIT);
}

export interface ClearFacts {
  signedIn: boolean;
  guest: boolean;
  placement: string;
  stationId: number | null;
  total: number;
  passed: boolean;
  cleanFirstTry: boolean;
  attempt: number;
  elapsedMs: number | null;
  scoredSteps: number;
}

/** Why a submit is not a station clear, or null when it is one. */
export function clearRefusal(f: ClearFacts): string | null {
  if (!f.signedIn || f.guest) return "guest";
  if (f.placement !== "station" || f.stationId === null) return "not_station";
  if (f.total <= 0 || f.scoredSteps <= 0) return "nothing_scored";
  if (!f.passed) return "not_passed";
  if (f.attempt !== 1) return "not_first_attempt";
  if (!f.cleanFirstTry) return "not_clean";
  if (f.elapsedMs === null) return "no_time";
  if (f.elapsedMs < MIN_MS_PER_STEP * f.scoredSteps) return "too_fast";
  return null;
}

export function stationRef(stationId: number): string {
  return `station:${stationId}`;
}

// --- best effort -------------------------------------------------------------------

/** A ledger write never breaks the submit, turn or reset around it: log and go on. */
export function bestEffort<T>(work: Promise<T>, what: string, log: (msg: string) => void = (m) => console.error(m)): Promise<T | undefined> {
  return work.catch((e: unknown) => {
    log(`[ledger] ${what} failed: ${e instanceof Error ? e.message : String(e)}`);
    return undefined;
  });
}

// --- reset cooldown ---------------------------------------------------------------

/** When the next reset is allowed, or null when it is allowed now. */
export function resetBlockedUntil(lastReset: Date | null, now: Date): Date | null {
  if (!lastReset) return null;
  const until = new Date(lastReset.getTime() + RESET_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);
  return until > now ? until : null;
}

/** 「12 月 12 日」 in Taipei, for the 冷卻中 message. */
export function taipeiDateLabel(at: Date): string {
  const [, m, d] = taipeiDay(at).split("-").map(Number);
  return `${m} 月 ${d} 日`;
}

// --- the signed "opened at" token ---------------------------------------------------

function sign(secret: string, studentId: string, taskSetId: string, openedAt: number): string {
  return createHmac("sha256", secret).update(`${studentId}|${taskSetId}|${openedAt}`).digest("base64url").slice(0, 32);
}

/** Minted when the station page is rendered for a signed-in student. */
export function mintOpenToken(secret: string, studentId: string, taskSetId: string, openedAt: number): string {
  return `${openedAt}.${sign(secret, studentId, taskSetId, openedAt)}`;
}

/** The time the page was opened, or null for a missing, foreign, forged or future token. */
export function readOpenToken(secret: string, token: unknown, studentId: string, taskSetId: string, now: number): number | null {
  if (typeof token !== "string" || token.length > 80) return null;
  const m = /^(\d{10,15})\.([A-Za-z0-9_-]{32})$/.exec(token);
  if (!m) return null;
  const openedAt = Number(m[1]);
  if (!Number.isSafeInteger(openedAt) || openedAt > now) return null;
  const want = Buffer.from(sign(secret, studentId, taskSetId, openedAt));
  const got = Buffer.from(m[2]);
  return want.length === got.length && timingSafeEqual(want, got) ? openedAt : null;
}
