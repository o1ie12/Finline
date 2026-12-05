import "server-only";

/**
 * The score ledger's writes (migration 30, docs/plan-groups.md). Every call
 * here is best effort: a ledger failure is logged and the submit, turn or
 * reset goes on. Nothing here is read by a student-facing page yet; the
 * pilot report and the weekly card read it (Phases 2 and 3).
 */

import {
  getLineCompletions,
  getUnseenBadges,
  insertResetEvent,
  lastResetAt,
  ledgerBadge,
  ledgerStationClear,
  recordFirstAnswer,
  type LedgerWhen,
} from "@/lib/db";
import { badgeCards, type BadgeCard } from "@/lib/groups/badgeMoment";
import { LINE_SLUGS } from "@/lib/lines";
import {
  ALL_LINES_BADGE,
  DAILY_COUNTED_CLEARS,
  allLinesDone,
  bestEffort,
  mintOpenToken,
  readOpenToken,
  resetBlockedUntil,
  stationRef,
  taipeiDay,
  taipeiWeekStart,
} from "./rules";

export function ledgerWhen(at: Date): LedgerWhen {
  return { earnedAt: at.toISOString(), day: taipeiDay(at), weekStart: taipeiWeekStart(at) };
}

// The service role key is a secret every server has; SCORE_TOKEN_SECRET
// separates the two when it is set.
function secret(): string {
  return process.env.SCORE_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "finline-score-local";
}

/** Minted when a signed-in student's station page is rendered. */
export function openTokenFor(studentId: string, taskSetId: string, now = Date.now()): string {
  return mintOpenToken(secret(), studentId, taskSetId, now);
}

/** Milliseconds since the page was opened, or null without a good token. */
export function elapsedSince(token: unknown, studentId: string, taskSetId: string, now = Date.now()): number | null {
  const openedAt = readOpenToken(secret(), token, studentId, taskSetId, now);
  return openedAt === null ? null : Math.min(now - openedAt, 2_000_000_000);
}

export function keepFirstAnswer(studentId: string, taskSetId: string, stepId: string, correct: boolean): Promise<void> {
  return bestEffort(recordFirstAnswer(studentId, taskSetId, stepId, correct), "first answer").then(() => undefined);
}

/** Record a clean station clear; true when it counts toward the week. */
export function noteStationClear(studentId: string, stationId: number, at: Date): Promise<boolean | null | undefined> {
  return bestEffort(ledgerStationClear(studentId, stationRef(stationId), ledgerWhen(at), DAILY_COUNTED_CLEARS), "station clear");
}

/** Record the 徽章 a save just reached (each one once, ever). */
export async function noteBadges(studentId: string, badgeIds: readonly string[], at: Date): Promise<void> {
  for (const id of badgeIds) await bestEffort(ledgerBadge(studentId, id, ledgerWhen(at)), `badge ${id}`);
}

/**
 * The 「你拿到徽章」 notices for the 人生 home: badges whose notice is not
 * opened yet. Empty for a guest, without migration 30/31, or when the
 * ledger can't be read; a badge whose write failed has no row, so no notice.
 */
export async function badgeNotices(studentId: string | null | undefined, story: Parameters<typeof badgeCards>[1]): Promise<BadgeCard[]> {
  if (!studentId) return [];
  const rows = await bestEffort(getUnseenBadges(studentId), "unseen badges");
  return rows ? badgeCards(rows, story) : [];
}

/** 錢途全通: every course line in line_completions. Called after a completion is written. */
export async function noteLineCompleted(studentId: string, at = new Date()): Promise<void> {
  const done = await bestEffort(getLineCompletions(studentId), "line completions");
  if (done && allLinesDone(done, LINE_SLUGS)) await bestEffort(ledgerBadge(studentId, ALL_LINES_BADGE, ledgerWhen(at)), "badge allLines");
}

/** When the student may reset again, or null for now (also when the ledger can't be read). */
export async function resetCooldown(studentId: string, now = new Date()): Promise<Date | null> {
  const last = await bestEffort(lastResetAt(studentId), "last reset");
  if (last === undefined) {
    console.warn("[ledger] reset cooldown unavailable (migration-30 not applied?); reset allowed");
    return null;
  }
  return resetBlockedUntil(last, now);
}

export function noteReset(studentId: string, at = new Date()): Promise<void> {
  return bestEffort(insertResetEvent(studentId, ledgerWhen(at)), "reset").then(() => undefined);
}
