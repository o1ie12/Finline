import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LifeShell } from "@/components/life/ui/LifeShell";
// Server component: Phosphor's ssr entry (no React context).
import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import s from "@/components/life/home.module.css";
import { FLOW_V2, LIFE_MAIN } from "@/lib/flags";
import { CHAPTERS } from "@/lib/lifeGame/chapters";
import { endStation, getLine } from "@/lib/lines";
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
    <LifeShell className={s.page}>
      <div className={`${s.body} ${s.wide}`}>
        <h1 className={s.stepTitle}>練習</h1>
        <p className={s.lead}>每一章的模擬都可以在這裡重玩。每次的情況都不一樣，結果不會改變你的人生。</p>
        <ul className={`${s.list} ${s.practiceList}`}>
          {CHAPTERS.map((c) => {
            const line = getLine(c.slug)!;
            const end = endStation(line);
            const href = FLOW_V2 && line.sim.taskEnd ? `/line/${line.slug}/end?practice=1` : `/line/${line.slug}/simulation?practice=1`;
            return (
              <li key={c.slug}>
                <Link href={href} className={s.practiceItem} style={{ "--line": line.color } as React.CSSProperties}>
                  <span className={s.practiceDot} aria-hidden />
                  <span className={s.practiceName}>
                    <strong>{line.name}</strong>
                    <span className={s.muted}>{end.title}</span>
                  </span>
                  <CaretRightIcon size={16} aria-hidden className={s.practiceCaret} />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </LifeShell>
  );
}
