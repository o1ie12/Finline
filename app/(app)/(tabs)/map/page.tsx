import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Catalogue } from "@/components/course/Catalogue";
import { CourseBoard } from "@/components/course/CourseBoard";
import { RouteHub } from "@/components/route/RouteHub";
import { LifeResume } from "@/components/route/LifeResume";
import { peekLife } from "@/lib/lifeGame/lifeServer";
import { readRouteView } from "@/lib/routeMap";
import { catalogueArt } from "@/lib/coursePreview";
import { pageStyles as ps } from "@/components/page/Page";
import { getLatestSimulationRunsByLine, getLineCompletions, getProgress } from "@/lib/db";
import { HOME_HREF, HOME_LABEL, LIFE_MAIN, LIFE_SIM } from "@/lib/flags";
import { courseOutline } from "@/lib/curriculum";
import { effectiveMode } from "@/lib/modeModel";
import { needsOnboarding } from "@/lib/onboarding";
import { allLineStatuses } from "@/lib/progressModel";
import { programView } from "@/lib/programView";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "路線" };

/**
 * 課程 (2026-11-12): the course catalogue with the student's progress, the
 * same page as /lines inside the signed-in frame.
 */
export default async function MapPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = readRouteView((await searchParams).view);
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/lines");
  if (LIFE_SIM && needsOnboarding(student)) redirect("/onboarding/goal");
  const mode = effectiveMode(student.mode);
  const [progress, runsByLine, completed] = await Promise.all([getProgress(student.id), getLatestSimulationRunsByLine(student.id), getLineCompletions(student.id)]);
  const courses = programView({ statuses: allLineStatuses(progress, runsByLine, mode, completed), progress, runsByLine, mode });
  const next = courses.find((c) => c.state === "started" && c.nextHref) ?? courses.find((c) => c.state === "new");
  // 人生 on: the ruled board, like the home (2026-12-05).
  if (LIFE_MAIN) {
    const current = next ?? null;
    // user-flow E: a course-home student sees where their life stands; a life-home student does not.
    const aside = student.home === "courses" ? <LifeResume timeLabel={(await peekLife(student).catch(() => null))?.timeLabel ?? null} /> : null;
    const modules = current ? courseOutline(current.slug).modules.map((m) => ({ index: m.index, title: m.title, summary: m.summary, minutes: m.minutes })) : [];
    return <RouteHub path="/map" view={view} courses={courses} framed fit="board" aside={aside} list={<CourseBoard courses={courses} current={current} modules={modules} />} />;
  }
  return (
    <div className={ps.frame}>
      <RouteHub path="/map" view={view} courses={courses} framed list={<Catalogue art={catalogueArt()} courses={courses} signedIn framed start={next ? { href: next.nextHref ?? `/line/${next.slug}`, label: next.state === "started" ? `繼續：${next.name}` : `開始：${next.name}` } : { href: HOME_HREF, label: HOME_LABEL }} />} />
    </div>
  );
}
