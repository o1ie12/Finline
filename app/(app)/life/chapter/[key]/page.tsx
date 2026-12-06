import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeChapter } from "@/components/life/LifeChapter";
import { LifeShell } from "@/components/life/ui/LifeShell";
import { TabFrame } from "@/components/ui/TabFrame";
import s from "@/components/life/home.module.css";
import { LIFE_MAIN } from "@/lib/flags";
import { chapterOf } from "@/lib/lifeGame/chapters";
import { chapterInfo, loadLife, quickQuestions } from "@/lib/lifeGame/lifeServer";
import { chapterLabel } from "@/lib/lifeGame/lifeView";
import { getModule } from "@/lib/modules";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "章節" };

/**
 * A 人生 chapter part: the moment, the quick questions before (part 1), the
 * line's own station (/line/<slug>/station/<n>?life=<key>), then the same
 * questions after (the last part). Scored on the server. Inside the tab
 * frame, so the sidebar (the tab bar on a phone) is always a way back.
 */
export default async function LifeChapterPage({ params }: { params: Promise<{ key: string }> }) {
  if (!LIFE_MAIN) notFound();
  const key = decodeURIComponent((await params).key);
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect(`/signup?next=/life`);
  const life = await loadLife(student);
  if ("error" in life) throw new Error(`life load failed: ${life.error}`);
  const info = chapterInfo(life, key);
  const label = chapterLabel(key);
  if (!info || !label) notFound();
  const mod = getModule(info.part.station);
  const def = chapterOf(info.part.slug)!;
  const questions = info.needsPre || info.needsPost ? quickQuestions(life.state.seed, info.part.slug).map((q) => ({ id: q.id, q: q.q, options: q.options })) : [];
  return (
    <TabFrame>
      <LifeShell className={s.page}>
        <LifeChapter
          chapterKey={key}
          info={info}
          name={label.name}
          color={label.color}
          partsTotal={def.parts.length}
          stationName={mod?.station ?? "單元"}
          stationHref={`/line/${info.part.slug}/station/${info.part.station}?life=${encodeURIComponent(key)}`}
          courseHref={`/line/${info.part.slug}/course/${info.part.station}`}
          questions={questions}
          hidden={!!def.hidden}
          lesson={mod?.subtitle ?? info.part.lead}
        />
      </LifeShell>
    </TabFrame>
  );
}
