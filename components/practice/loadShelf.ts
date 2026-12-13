import "server-only";
import { getLineCompletions, getProgress, getSimulationRunsForStudent, getSoloLifeSave } from "@/lib/db";
import { FLOW_V2 } from "@/lib/flags";
import { CHAPTERS } from "@/lib/lifeGame/chapters";
import { adoptStory } from "@/lib/lifeGame/lifeCore";
import { routeFor } from "@/lib/lifeGame/lifeView";
import { LifeStateSchema } from "@/lib/lifeGame/types";
import { getLine } from "@/lib/lines";
import { practiceShelf, type RouteStatus, type ShelfLine } from "@/lib/practiceShelf";
import type { Student } from "@/lib/types";

/**
 * What 練習 and (rebuild Phase 2) 遊戲 show a student: the lines met, the
 * lines not met yet, and where each line's ending plays as practice. Read
 * only: it never creates or changes a save. Moved here from the 練習 page so
 * both pages read the same thing.
 */
export async function loadShelf(student: Student): Promise<{ met: ShelfLine[]; locked: ShelfLine[]; endHref: Record<string, string>; started: boolean }> {
  const [save, progress, completed, runs] = await Promise.all([
    getSoloLifeSave(student.id).catch(() => null),
    getProgress(student.id).catch(() => []),
    getLineCompletions(student.id).catch(() => new Set<string>()),
    getSimulationRunsForStudent(student.id).catch(() => []),
  ]);
  const stationsDone = new Set(progress.filter((x) => x.completed_at).map((x) => x.module_number));
  const parsed = save ? LifeStateSchema.safeParse(save.state) : null;
  const story = parsed?.success ? adoptStory(parsed.data).story : null;
  const started = !!story?.onboarded;
  const route = started && story ? (Object.fromEntries(routeFor(story, stationsDone).map((r) => [r.slug, r.status])) as Record<string, RouteStatus>) : null;
  const shelf = practiceShelf({ route, stationsDone, completedLines: completed, runs });
  const endHref = Object.fromEntries(
    CHAPTERS.map((c) => {
      const line = getLine(c.slug)!;
      return [c.slug, FLOW_V2 && line.sim.taskEnd ? `/line/${line.slug}/end?practice=1` : `/line/${line.slug}/simulation?practice=1`];
    }),
  );
  return { met: shelf.met, locked: shelf.locked, endHref, started };
}
