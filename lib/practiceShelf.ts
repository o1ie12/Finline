/**
 * 練習 (user-flow spec D): which lines a student has met, pure and tested.
 *
 * A line is met when any of these is true:
 *   - its chapter is open or done on the life's route,
 *   - a station of it was finished in 課程 (module_progress) or the line
 *     was completed (line_completions),
 *   - its end simulation was played before (simulation_runs, any context).
 * Met lines come first, the last played first, then the rest of the met
 * lines in chapter order; the lines not met follow in chapter order.
 */
import { CHAPTERS, lineMeetsAt } from "@/lib/lifeGame/chapters";
import { getLine, type LineSlug } from "@/lib/lines";

export type RouteStatus = "locked" | "open" | "done";

export interface ShelfRun {
  line_slug: string;
  created_at: string;
  outcome_summary: Record<string, unknown>;
}

export interface ShelfLine {
  slug: LineSlug;
  met: boolean;
  /** ISO time of the last run, any context. */
  lastPlayed: string | null;
  /** The best scored run, when the runs store a score (score/total or correct/total). */
  best: { score: number; total: number } | null;
  /** 在人生裡遇到才會開 · {when} */
  when: string;
}

/** A run's score, when its outcome keeps one; nothing is added to the table for it. */
export function runScore(outcome: Record<string, unknown>): { score: number; total: number } | null {
  const total = outcome.total;
  const score = typeof outcome.score === "number" ? outcome.score : outcome.correct;
  if (typeof score !== "number" || typeof total !== "number" || !Number.isFinite(score) || !(total > 0) || score < 0 || score > total) return null;
  return { score, total };
}

export function practiceShelf(input: {
  /** Life route statuses by line; null when the student has no life yet. */
  route: Partial<Record<string, RouteStatus>> | null;
  stationsDone: ReadonlySet<number>;
  completedLines: ReadonlySet<string>;
  runs: readonly ShelfRun[];
}): { met: ShelfLine[]; locked: ShelfLine[] } {
  const lines: ShelfLine[] = CHAPTERS.map((c) => {
    const line = getLine(c.slug)!;
    const runs = input.runs.filter((r) => r.line_slug === c.slug);
    const status = input.route?.[c.slug];
    const met =
      status === "open" ||
      status === "done" ||
      input.completedLines.has(c.slug) ||
      line.stationModules.some((n) => input.stationsDone.has(n)) ||
      runs.length > 0;
    const lastPlayed = runs.reduce<string | null>((at, r) => (at === null || r.created_at > at ? r.created_at : at), null);
    const best = runs.reduce<{ score: number; total: number } | null>((b, r) => {
      const s = runScore(r.outcome_summary);
      return s && (!b || s.score / s.total > b.score / b.total) ? s : b;
    }, null);
    return { slug: c.slug, met, lastPlayed, best, when: lineMeetsAt(c.slug) ?? "" };
  });
  const order = (l: ShelfLine) => CHAPTERS.findIndex((c) => c.slug === l.slug);
  const met = lines
    .filter((l) => l.met)
    .sort((a, b) => {
      if (a.lastPlayed && b.lastPlayed) return a.lastPlayed < b.lastPlayed ? 1 : a.lastPlayed > b.lastPlayed ? -1 : order(a) - order(b);
      if (a.lastPlayed) return -1;
      if (b.lastPlayed) return 1;
      return order(a) - order(b);
    });
  return { met, locked: lines.filter((l) => !l.met) };
}
