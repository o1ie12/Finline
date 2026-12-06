import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PracticeShelf } from "@/components/practice/PracticeShelf";
import b from "@/components/ui/board.module.css";
import { getLineCompletions, getProgress, getSimulationRunsForStudent, getSoloLifeSave } from "@/lib/db";
import { FLOW_V2, LIFE_MAIN } from "@/lib/flags";
import { CHAPTERS } from "@/lib/lifeGame/chapters";
import { adoptStory } from "@/lib/lifeGame/lifeCore";
import { routeFor } from "@/lib/lifeGame/lifeView";
import { LifeStateSchema } from "@/lib/lifeGame/types";
import { getLine } from "@/lib/lines";
import { practiceShelf, type RouteStatus } from "@/lib/practiceShelf";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "練習" };

/**
 * 練習 (人生 Phase 3; user-flow spec D): every line's end simulation, alone,
 * with a fresh draw, outside the life. Lines the student has met (in the
 * life, in 課程, or played before) are playable; the rest wait, locked, until
 * the life reaches them or a station of them is finished in 課程. The
 * ?practice=1 on the link marks the run as practice (app/api/simulation):
 * stored in the same table, never a line completion, never read by the life.
 */
export default async function PracticePage() {
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup?next=/practice");
  const [save, progress, completed, runs] = await Promise.all([
    getSoloLifeSave(student.id).catch(() => null),
    getProgress(student.id).catch(() => []),
    getLineCompletions(student.id).catch(() => new Set<string>()),
    getSimulationRunsForStudent(student.id).catch(() => []),
  ]);
  const stationsDone = new Set(progress.filter((x) => x.completed_at).map((x) => x.module_number));
  // Read only: 練習 never creates or changes a save.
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
  return (
    <div className={b.page}>
      <div className={b.inner}>
        <header className={b.head}>
          <h1 className={b.title}>練習</h1>
          <p className={b.lede}>你在人生裡遇過的遊戲，都可以在這裡重玩。每次情況都不一樣，結果不會改變你的人生。</p>
        </header>
        <PracticeShelf met={shelf.met} locked={shelf.locked} endHref={endHref} noLife={!started} />
      </div>
    </div>
  );
}
