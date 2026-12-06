/**
 * 人生's pure server helpers (no storage): adopting old saves, the adult
 * guard and bookkeeping, the chapter quick questions. lifeServer.ts adds the
 * session and the database around them; tests call these directly.
 */

import type { LineSlug } from "@/lib/lines";
import type { QuizQuestion } from "@/lib/modules";
import { getPrePostQuestions } from "@/lib/prePostQuestions";
import { chapterOf, partOf, QUICK_QUESTION_COUNT } from "./chapters";
import { draw } from "./rng";
import { cardBalance, cardRevolving, netWorth } from "./stats";
import { adultBirthday, adultStory, logAdultChoices, newStory, openChapters, type AdultSnapshot, type Story, type StoryCtx } from "./story";
import type { LifeState } from "./types";

/** Give a save its story when it has none: a fresh life, or an adult one for a save already under way. */
export function adoptStory(state: LifeState): LifeState {
  if (state.story) return state;
  const fresh = state.turn === 0 && state.history.length === 0;
  return { ...state, story: fresh ? newStory() : adultStory(netWorth(state).total) };
}

export function adultSnapshot(s: LifeState): AdultSnapshot {
  return {
    turn: s.turn,
    ageMonths: s.ageMonths,
    netWorth: netWorth(s).total,
    efMonths: s.stats.efMonths,
    etfMonthly: s.plan.etfMonthly,
    cardRevolving: cardRevolving(s),
    cardBalance: cardBalance(s),
    insured: s.insurance.medical || s.insurance.accident || s.insurance.life,
    housing: s.housing,
  };
}

/** Null when the adult action may run; else why not. */
export function adultGuard(state: LifeState): string | null {
  const story = state.story;
  if (!story) return null; // a save from before 人生, or a class team
  if (story.stage !== "adult") return "not_adult";
  if (state.phase === "payday") {
    const waiting = Object.entries(story.chapters).some(([key, c]) => c.status !== "done" && partOf(key)?.trigger.stage === "adult" && !isOptional(key));
    if (waiting) return "chapter_waiting";
  }
  return null;
}

function isOptional(key: string): boolean {
  return !!chapterOf(key.split(":")[0])?.optional;
}

/** After an adult action: log the choices for the recap, the birthday, and open due chapters. */
export function afterAdultAction(before: LifeState, after: LifeState): LifeState {
  if (!after.story) return after;
  const story = structuredClone(after.story);
  const a = adultSnapshot(after);
  logAdultChoices(story, adultSnapshot(before), a);
  adultBirthday(story, a, before.turn);
  openChapters(story, { stage: "adult", turn: after.turn, efMonths: after.stats.efMonths }, new Date().toISOString());
  return { ...after, story };
}

/** The chapter's quick questions: the same three before and after, picked by the save's seed. */
export function quickQuestions(seed: number, slug: LineSlug): QuizQuestion[] {
  const bank = getPrePostQuestions(slug);
  if (bank.length <= QUICK_QUESTION_COUNT) return bank;
  const idx = bank.map((_, i) => i);
  // Seeded shuffle, then keep bank order among the picked ones.
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(draw(seed, 0, `quick:${slug}:${i}`) * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, QUICK_QUESTION_COUNT).sort((a, b) => a - b).map((i) => bank[i]);
}


/** Prologue and bridge draws sit far above any adult turn, so they never share a stream. */
export const STORY_TURN_BASE = 100_000;

/**
 * The context a story action runs in, from the save's seed: the same for a
 * signed-in life and for a guest's life replayed at sign-up, so a replay
 * gives the same result as the guest saw.
 */
export function storyCtxFor(seed: number, pensionRate: number, story: Story, opts: { holdChapters?: boolean; nowIso?: string } = {}): StoryCtx {
  const month = story.stage === "prologue" ? (story.prologue?.month ?? 0) : 50 + (story.bridge?.year ?? 0);
  return {
    nowIso: opts.nowIso ?? new Date().toISOString(),
    draw: (label: string) => draw(seed, STORY_TURN_BASE + month, label),
    // 職涯線 part 1 done: the summer job has more hours.
    summerJob: story.chapters["zhiya:1"]?.status === "done",
    pensionRate,
    holdChapters: opts.holdChapters,
  };
}
