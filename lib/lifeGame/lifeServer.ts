import "server-only";
import { isDeepStrictEqual } from "node:util";

/**
 * 人生 on the server: the one life around the adult engine (story.ts).
 *
 * The life lives in the student's solo save (`life_game_saves.state.story`),
 * so there is still one save per student. The browser sends story actions
 * and chapter steps; balances, scores and chapter results are worked out
 * here. Adult months still go through /api/life-game/action, with
 * `adultGuard` and `afterAdultAction` around the engine.
 */

import {
  bumpDailyActivity,
  createLineTest,
  getProgress,
  getSoloLifeSave,
  recordLineCompletion,
} from "@/lib/db";
import { LIFE_MAIN } from "@/lib/flags";
import { getPrePostQuestions, prePostBankVersion, scoreAnswers } from "@/lib/prePostQuestions";
import type { Student } from "@/lib/types";
import { taipeiDay } from "@/lib/streak";
import { noteLineCompleted } from "@/lib/ledger/server";
import { chapterOf, isPostPart, partOf, type ChapterPart } from "./chapters";
import { adoptStory, quickQuestions, storyCtxFor } from "./lifeCore";
import { newGame } from "./engine";
import { gameContextFor, loadOrCreateSolo, persist, type LoadedGame } from "./server";
import { lifeView } from "./lifeView";
import { LifeStateSchema } from "./types";
import { netWorth } from "./stats";
import { applyStoryAction, finishPart, openChapters, StoryActionSchema, type Story } from "./story";
import { replayGuest, type GuestLife } from "./guest";
import type { LifeState } from "./types";

export interface LoadedLife extends LoadedGame {
  story: Story;
  /** Station modules the student has completed (any context). */
  stationsDone: Set<number>;
}

/**
 * Where the student's life stands, read only (user-flow E: the /map card):
 * its time label, or null when no life has been started. Never creates or
 * changes a save.
 */
export async function peekLife(student: Student): Promise<{ timeLabel: string } | null> {
  if (!LIFE_MAIN) return null;
  const save = await getSoloLifeSave(student.id);
  const parsed = save ? LifeStateSchema.safeParse(save.state) : null;
  if (!parsed?.success) return null;
  const state = adoptStory(parsed.data);
  if (!state.story?.onboarded) return null;
  const ctx = await gameContextFor(student);
  return { timeLabel: lifeView(state, ctx, state.story).timeLabel };
}

/** Load the student's life (and save the story the first time it is given one). */
export async function loadLife(student: Student): Promise<LoadedLife | { error: "save_unreadable" | "stale" | "life_off" }> {
  if (!LIFE_MAIN) return { error: "life_off" };
  const [loaded, progress] = await Promise.all([loadOrCreateSolo(student), getProgress(student.id)]);
  if ("error" in loaded) return loaded;
  const stationsDone = new Set(progress.filter((p) => p.completed_at).map((p) => p.module_number));
  if (loaded.state.story) return { ...loaded, story: loaded.state.story, stationsDone };
  const state = adoptStory(loaded.state);
  const save = await persist(loaded.save, state);
  if (!save) return { error: "stale" };
  return { save, state, ctx: loaded.ctx, story: state.story!, stationsDone };
}

function storyCtx(state: LifeState, story: Story) {
  return storyCtxFor(state.seed, state.pension.rate, story);
}

export type LifeActionResult =
  | { ok: true; life: LoadedLife; newMonth: boolean }
  | { ok: false; error: string; status: number };

/**
 * One prologue or bridge step. `startAdult` builds the adult engine's first
 * month from the bridge's money, with the story carried across.
 */
export async function lifeAction(student: Student, body: unknown): Promise<LifeActionResult> {
  const life = await loadLife(student);
  if ("error" in life) return { ok: false, error: life.error, status: life.error === "stale" ? 409 : life.error === "life_off" ? 404 : 500 };
  const action = StoryActionSchema.safeParse((body as { action?: unknown } | null)?.action);
  if (!action.success) return { ok: false, error: "invalid_action", status: 400 };
  const res = applyStoryAction(life.story, action.data, storyCtx(life.state, life.story));
  if (!res.ok) return { ok: false, error: res.error, status: res.error === "chapter_waiting" ? 409 : 422 };

  let state: LifeState = { ...life.state, story: res.story };
  if (action.data.type === "startAdult" && res.story.stage === "adult") {
    const b = res.story.bridge!;
    const adult = newGame(life.state.seed, life.ctx, { cash: b.cash, demand: b.bank });
    const story = { ...res.story, netWorthAtBirthday: netWorth(adult).total };
    openChapters(story, { stage: "adult", turn: 0, efMonths: adult.stats.efMonths }, new Date().toISOString());
    state = { ...adult, story };
  }
  const save = await persist(life.save, state);
  if (!save) return { ok: false, error: "stale", status: 409 };
  const prevMonth = life.story.prologue?.month ?? -1;
  const newMonth = (state.story!.prologue?.month ?? -1) > prevMonth || state.story!.stage !== life.story.stage || (state.story!.bridge?.year ?? 0) > (life.story.bridge?.year ?? 0);
  if (newMonth) await bumpDailyActivity(student.id, taipeiDay(new Date()));
  return { ok: true, life: { ...life, save, state, story: state.story! }, newMonth };
}

export { adoptStory, adultGuard, adultSnapshot, afterAdultAction, quickQuestions } from "./lifeCore";

export type ClaimResult =
  | { ok: true; life: LoadedLife; whole: boolean }
  | { ok: false; error: "already_onboarded" | "guest_invalid" | "stale" | "save_unreadable" | "life_off" };

/**
 * Sign-up carries a guest's life over (first ten minutes, Phase 1): the
 * guest's choices are played again, through the engine, from the account's
 * own fresh story and seed. The browser's list is the only input; a list the
 * engine refuses is refused whole: then the account starts at month 0 with
 * the guest's character and school (B5), that is, the list's first action
 * (`onboard`, which carries the school) on its own. An account that already
 * has a life keeps it (D8). The replay is saved once, without 徽章 (a guest
 * earns none), and is not a day of play for the streak.
 */
/** The account's story is what this guest list replays to from a fresh story with the account's seed (whole, or the refused-list start). */
function holdsGuestLife(life: LoadedLife, guest: GuestLife): boolean {
  const opts = { seed: life.state.seed, pensionRate: life.state.pension.rate };
  let replay = replayGuest(guest.actions, opts);
  if (!replay.ok) replay = replayGuest(guest.actions.slice(0, 1), opts);
  if (!replay.ok) return false;
  const a = life.story;
  const b = replay.story;
  return (
    isDeepStrictEqual(a.school, b.school) &&
    isDeepStrictEqual(a.decisions, b.decisions) &&
    (a.prologue?.month ?? null) === (b.prologue?.month ?? null) &&
    a.stage === b.stage
  );
}

export async function claimGuestLife(student: Student, guest: GuestLife): Promise<ClaimResult> {
  const life = await loadLife(student);
  if ("error" in life) return { ok: false, error: life.error };
  if (life.story.onboarded) {
    // The same claim sent twice (a client navigation to /life can fetch the
    // redirect and then load it): the account already holds this guest's life.
    if (holdsGuestLife(life, guest)) return { ok: true, whole: true, life };
    return { ok: false, error: "already_onboarded" };
  }
  const opts = { seed: life.state.seed, pensionRate: life.state.pension.rate, start: life.story };
  let replay = replayGuest(guest.actions, opts);
  const whole = replay.ok;
  if (!replay.ok) replay = replayGuest(guest.actions.slice(0, 1), opts);
  if (!replay.ok) return { ok: false, error: "guest_invalid" };
  const state: LifeState = { ...life.state, story: replay.story };
  const save = await persist(life.save, state, { badges: false });
  if (!save) return { ok: false, error: "stale" };
  return { ok: true, whole, life: { ...life, save, state, story: replay.story } };
}

// --- chapters ----------------------------------------------------------------------

export type ChapterStep = "pre" | "start" | "finish";

export interface ChapterInfo {
  part: ChapterPart;
  status: "open" | "playing" | "done";
  isFirst: boolean;
  isLast: boolean;
  stationDone: boolean;
  needsPre: boolean;
  needsPost: boolean;
}

export function chapterInfo(life: LoadedLife, key: string): ChapterInfo | null {
  const part = partOf(key);
  const c = life.story.chapters[key];
  if (!part || !c) return null;
  const def = chapterOf(part.slug)!;
  const isFirst = part.part === 1;
  const isLast = part.part === def.parts.length;
  const q = life.story.quick[part.slug];
  const hasQuestions = getPrePostQuestions(part.slug).length > 0;
  return {
    part,
    status: c.status,
    isFirst,
    isLast,
    stationDone: life.stationsDone.has(part.station),
    needsPre: hasQuestions && isFirst && c.status !== "done" && (q?.pre ?? null) === null,
    // D7: on the line's last part inside the stage of its first part, once.
    needsPost: hasQuestions && isPostPart(part) && c.status !== "done" && (q?.post ?? null) === null,
  };
}

export type ChapterStepResult =
  | {
      ok: true;
      life: LoadedLife;
      score?: { score: number; total: number };
      /** After the post: the score before, when it was on the same bank (D5); null otherwise. */
      before?: number | null;
      chapterDone: boolean;
    }
  | { ok: false; error: string; status: number };

/**
 * One chapter step. pre: the quick questions before (scored here, a
 * line_tests row marked life). start: the part is being played. finish: the
 * station is done (module_progress), the post questions on the last part,
 * the skill goes up; the last part marks the line complete for teacher pages.
 * recap (Phase C): the unit was done in 課程 before the moment came.
 */
export async function chapterStep(student: Student, key: string, body: unknown): Promise<ChapterStepResult> {
  const life = await loadLife(student);
  if ("error" in life) return { ok: false, error: life.error, status: life.error === "stale" ? 409 : 500 };
  const info = chapterInfo(life, key);
  if (!info) return { ok: false, error: "not_open", status: 404 };
  const b = (body ?? {}) as { step?: unknown; answers?: unknown };
  const step = b.step;
  const story = structuredClone(life.story);
  const slug = info.part.slug;
  const def = chapterOf(slug)!;
  let score: { score: number; total: number } | undefined;
  let before: number | null | undefined;
  let chapterDone = false;
  const nowIso = new Date().toISOString();

  if (step === "pre") {
    if (!info.needsPre) return { ok: false, error: "no_pre", status: 409 };
    const scored = scoreAnswers(quickQuestions(life.state.seed, slug), b.answers);
    if (!scored) return { ok: false, error: "invalid_answers", status: 400 };
    // D7: the score is stored, and the browser is told nothing about it.
    score = scored;
    story.quick[slug] = { pre: scored.score, post: null, total: scored.total, bank: prePostBankVersion(slug) };
    await createLineTest({ student_id: student.id, line_slug: slug, phase: "pre", score: scored.score, total: scored.total, bank_version: prePostBankVersion(slug), context: "life" });
  } else if (step === "start") {
    if (info.status === "done") return { ok: false, error: "done", status: 409 };
    if (info.needsPre) return { ok: false, error: "pre_first", status: 409 };
    story.chapters[key] = { ...story.chapters[key], status: "playing" };
  } else if (step === "finish") {
    if (info.status === "done") return { ok: false, error: "done", status: 409 };
    if (!info.stationDone) return { ok: false, error: "station_not_done", status: 409 };
    if (info.needsPost) {
      const scored = scoreAnswers(quickQuestions(life.state.seed, slug), b.answers);
      if (!scored) return { ok: false, error: "invalid_answers", status: 400 };
      score = scored;
      const prev = story.quick[slug];
      const bank = prePostBankVersion(slug);
      // A pair only on one bank version and size: a pre answered before
      // Phase D (bank null) or on an older bank is never compared.
      before = prev && prev.pre !== null && prev.bank === bank && prev.total === scored.total ? prev.pre : null;
      story.quick[slug] = { pre: prev?.pre ?? null, post: scored.score, total: scored.total, bank: prev?.bank ?? null };
      // 組隊 Phase 1: answering the questions after counts toward the skill
      // (it used to need a gain over the questions before; a score must
      // never pay for improving on the pre test).
      story.skills[def.skill] += 1;
      await createLineTest({ student_id: student.id, line_slug: slug, phase: "post", score: scored.score, total: scored.total, bank_version: prePostBankVersion(slug), context: "life" });
    }
    chapterDone = finishPart(story, key, def.skill, nowIso);
  } else if (step === "recap") {
    // Phase C: the unit was already done in 課程. The part is done with the
    // recap card, and gets what finishing it gives (the skill, and the line
    // marked complete when it is the last part). No quick questions: they
    // measure the unit, which was played outside 人生.
    if (info.status === "done") return { ok: false, error: "done", status: 409 };
    if (!info.stationDone) return { ok: false, error: "station_not_done", status: 409 };
    chapterDone = finishPart(story, key, def.skill, nowIso);
  } else {
    return { ok: false, error: "invalid_step", status: 400 };
  }

  const state = { ...life.state, story };
  const save = await persist(life.save, state);
  if (!save) return { ok: false, error: "stale", status: 409 };
  if (step === "finish" || step === "recap") {
    if (chapterDone) {
      await recordLineCompletion(student.id, slug);
      await noteLineCompleted(student.id);
    }
    await bumpDailyActivity(student.id, taipeiDay(new Date()));
  }
  return { ok: true, life: { ...life, save, state, story }, score, before, chapterDone };
}

/**
 * What the browser gets back from a chapter step. D7 (master fix Phase D):
 * the questions before get nothing back, not the score, the answers or why.
 * Those come after the questions after, with the score before when it is on
 * the same bank.
 */
export function chapterReply(body: unknown, res: Extract<ChapterStepResult, { ok: true }>, key: string) {
  const info = chapterInfo(res.life, key);
  const isPost = (body as { step?: unknown } | null)?.step === "finish" && !!res.score;
  const reveal =
    isPost && info ? quickQuestions(res.life.state.seed, info.part.slug).map((q) => ({ id: q.id, answer: q.answer, explain: q.explain })) : null;
  return {
    info,
    score: isPost ? (res.score ?? null) : null,
    before: isPost ? (res.before ?? null) : null,
    reveal,
    chapterDone: res.chapterDone,
  };
}
