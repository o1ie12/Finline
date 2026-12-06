import "server-only";

/**
 * Server-side glue for the life game: gather the facts the engine needs from
 * the rest of the app (completions, profile, 學貸線's repayment), and load,
 * create and save games. Only API routes and server components call this.
 */

import {
  createLifeSave,
  getLatestSimulationRunsByLine,
  getLineCompletions,
  getProgress,
  getSoloLifeSave,
  getTeamLifeSave,
  updateLifeSave,
} from "@/lib/db";
import { effectiveMode } from "@/lib/modeModel";
import { allLineStatuses } from "@/lib/progressModel";
import { readStoredResult } from "@/lib/sims/types";
import { readProfile } from "@/lib/studentProfile";
import type { LifeGameSave, Student } from "@/lib/types";
import { newGame, syncWithContext, type GameContext } from "./engine";
import { newSeed } from "./rng";
import { LifeStateSchema, type LifeState } from "./types";
import { gainedBadges } from "@/lib/ledger/rules";
import { noteBadges, noteReset, resetCooldown } from "@/lib/ledger/server";

export interface LoadedGame {
  save: LifeGameSave;
  state: LifeState;
  ctx: GameContext;
}

/** Completed lines: sticky completions ∪ live status, in the student's mode (02 §7.1). */
export async function completedLines(student: Student): Promise<Set<string>> {
  const [progress, runsByLine, sticky] = await Promise.all([
    getProgress(student.id),
    getLatestSimulationRunsByLine(student.id, { excludePractice: true }),
    getLineCompletions(student.id),
  ]);
  const statuses = allLineStatuses(progress, runsByLine, effectiveMode(student.mode), sticky);
  const done = new Set<string>(sticky);
  for (const s of statuses) if (s.complete) done.add(s.line.slug);
  return done;
}

export async function gameContextFor(student: Student): Promise<GameContext> {
  const profile = readProfile(student.profile);
  const [completed, runsByLine] = await Promise.all([
    completedLines(student),
    getLatestSimulationRunsByLine(student.id, { excludePractice: true }),
  ]);
  let studentLoanMonthly: number | null = null;
  const loanRun = runsByLine["xuedai"];
  if (loanRun) {
    const r = readStoredResult(loanRun.kind, loanRun.outcome_summary);
    if (r && r.kind === "xuedai_student_loan_v2") studentLoanMonthly = Math.round(r.outcome.monthlyRepayment);
  }
  return {
    completed,
    profile: {
      careerPathId: profile.careerPathId,
      monthlyIncome: profile.monthlyIncome,
      creditRecord: profile.creditRecord,
    },
    studentLoanMonthly,
    goal: profile.goal ? { name: profile.goal.name, amount: profile.goal.amount, months: profile.goal.months } : null,
  };
}

function parseState(raw: unknown): LifeState | null {
  const parsed = LifeStateSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Load the student's solo game, creating one if none exists (02 §9 test 12). */
export async function loadOrCreateSolo(student: Student): Promise<LoadedGame | { error: "save_unreadable" }> {
  const ctx = await gameContextFor(student);
  let save = await getSoloLifeSave(student.id);
  if (!save) {
    const seed = newSeed();
    const state = newGame(seed, ctx);
    save = await createLifeSave({
      student_id: student.id,
      class_team_id: null,
      state,
      state_version: state.version,
      seed,
    });
  }
  const state = parseState(save.state);
  if (!state) return { error: "save_unreadable" };
  return { save, state: syncWithContext(state, ctx), ctx };
}

/**
 * 06 E7.14: 重新開始遊戲. The student's solo save starts over: a new seed and
 * month 1, written over the same row (one solo save per student). It works
 * on an unreadable save too, which is when a reset helps most. Line
 * completions, unlocks (derived from them) and the streak are untouched.
 * Null when someone saved in between: the caller asks the student to retry.
 * `cooldownUntil` when the last reset was under 7 days ago (組隊 Phase 1).
 */
export async function resetSolo(student: Student): Promise<LoadedGame | null | { cooldownUntil: Date }> {
  // 組隊 Phase 1: one reset per 7 days. 徽章 and the ledger are never wiped.
  const until = await resetCooldown(student.id);
  if (until) return { cooldownUntil: until };
  const ctx = await gameContextFor(student);
  const seed = newSeed();
  const state = newGame(seed, ctx);
  const save = await getSoloLifeSave(student.id);
  if (!save) {
    const created = await createLifeSave({ student_id: student.id, class_team_id: null, state, state_version: state.version, seed });
    await noteReset(student.id);
    return { save: created, state, ctx };
  }
  const saved = await updateLifeSave(save.id, LifeStateSchema.parse(state), save.updated_at, state.version, seed);
  if (saved) await noteReset(student.id);
  return saved ? { save: saved, state, ctx } : null;
}

/** A class team's shared save, created with the room's seed (02 §8). */
export async function loadOrCreateTeam(
  student: Student,
  classTeamId: string,
  seed: number,
): Promise<LoadedGame | { error: "save_unreadable" }> {
  const ctx = await gameContextFor(student);
  let save = await getTeamLifeSave(classTeamId);
  if (!save) {
    const state = newGame(seed, ctx);
    save = await createLifeSave({
      student_id: student.id,
      class_team_id: classTeamId,
      state,
      state_version: state.version,
      seed,
    });
  }
  const state = parseState(save.state);
  if (!state) return { error: "save_unreadable" };
  return { save, state: syncWithContext(state, ctx), ctx };
}

/** The milestones a stored save had reached (any shape; [] when unreadable). */
function milestonesOf(raw: unknown): string[] {
  const m = (raw as { story?: { milestones?: unknown } } | null)?.story?.milestones;
  return Array.isArray(m) ? m.filter((x): x is string => typeof x === "string") : [];
}

/**
 * Save a solo life with optimistic concurrency; null when someone else saved
 * first. Every solo-life save goes through here (docs/plan-groups.md §4), so
 * this is where 徽章 are recorded: the milestones the save gained, diffed
 * against the row it replaces, after the write succeeds. A class team's
 * save (persistClassTeam) never earns one.
 */
export async function persist(save: LifeGameSave, state: LifeState, opts: { badges?: boolean } = {}): Promise<LifeGameSave | null> {
  const saved = await updateLifeSave(save.id, LifeStateSchema.parse(state), save.updated_at);
  // A guest's months replayed at sign-up (lib/lifeGame/guest.ts) earn nothing: badges false.
  if (saved && save.class_team_id === null && opts.badges !== false) {
    const gained = gainedBadges(milestonesOf(save.state), state.story?.milestones);
    if (gained.length) await noteBadges(save.student_id, gained, new Date());
  }
  return saved;
}
