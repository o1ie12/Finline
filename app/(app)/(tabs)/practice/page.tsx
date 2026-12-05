import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TrackCard } from "@/components/ui/TrackCard";
import b from "@/components/ui/board.module.css";
import { FLOW_V2, LIFE_MAIN } from "@/lib/flags";
import { CHAPTERS } from "@/lib/lifeGame/chapters";
import { endStation, getLine } from "@/lib/lines";
import { lineStats } from "@/lib/lineStats";
import { getModule } from "@/lib/modules";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "練習" };

/**
 * 練習 (人生 Phase 3): every chapter's simulation alone, with a fresh draw,
 * outside the life. The ?practice=1 on the link marks the run as practice
 * (app/api/simulation): stored in the same table, never a line completion,
 * never read by the life.
 */
export default async function PracticePage() {
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup?next=/practice");
  return (
    <div className={b.page}>
      <div className={b.inner}>
        <header className={b.head}>
          <h1 className={b.title}>練習</h1>
          <p className={b.lede}>每一章的終點模擬都可以在這裡重玩。每次的情況都不一樣，結果不會改變你的人生。</p>
        </header>
        <ul className={b.grid}>
          {CHAPTERS.map((c) => {
            const line = getLine(c.slug)!;
            const end = endStation(line);
            const href = FLOW_V2 && line.sim.taskEnd ? `/line/${line.slug}/end?practice=1` : `/line/${line.slug}/simulation?practice=1`;
            const { stations } = lineStats(line);
            return (
              <li key={c.slug}>
                <TrackCard
                  line={line}
                  href={href}
                  promise={end.title}
                  stops={stations}
                  ends={[getModule(line.stationModules[0])?.station ?? "", end.name]}
                  meta={`${stations} 站，終點重玩`}
                  action="開始練習"
                />
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
