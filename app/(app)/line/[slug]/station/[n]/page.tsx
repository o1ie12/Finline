import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StationRunner } from "@/components/station/StationRunner";
import { countTaskAttempts, getTaskResults } from "@/lib/db";
import { FLOW_V2, LIFE_MAIN, LIFE_SIM } from "@/lib/flags";
import { partOf } from "@/lib/lifeGame/chapters";
import { openTokenFor } from "@/lib/ledger/server";
import { getLine } from "@/lib/lines";
import { effectiveMode } from "@/lib/modeModel";
import { getModule } from "@/lib/modules";
import { nextStopAfter } from "@/lib/stationNav";
import { readProfile } from "@/lib/studentProfile";
import { getCurrentStudent } from "@/lib/session";
import { GUEST, isOpenLesson } from "@/lib/tasks/check";
import { lessonForPage } from "@/lib/tasks/prepare";
import { lessonForStation } from "@/lib/tasks/registry";
import { reviewRedo } from "@/lib/reviewView";
import { seenVersionOf } from "@/lib/tour";
import { sanitizeHook } from "@/lib/tasks/sanitize";
import { lineVars } from "@/lib/design/lineVars";

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const mod = getModule(Number((await params).n));
  return { title: mod ? mod.station : "車站" };
}

/**
 * A station on the Part E design (06 E8.2 to E8.5): full screen, no tab bar.
 * Same lesson, scoring and storage as /line/[slug]/course/[n]; that page
 * keeps the older look and the reading page until every screen is rebuilt.
 */
export default async function StationPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; n: string }>;
  searchParams: Promise<{ hook?: string; review?: string; life?: string }>;
}) {
  const { slug, n } = await params;
  const { hook, review, life } = await searchParams;
  const num = Number(n);
  const line = getLine(slug);
  const mod = getModule(num);
  if (!line || !mod || !line.stationModules.includes(num)) notFound();

  const lesson = lessonForStation(line.slug, num);
  const student = await getCurrentStudent().catch(() => null);
  // 2026-11-13: a course's first module plays without an account.
  if (!lesson || (!student && !isOpenLesson(line.slug, lesson))) redirect(`/line/${line.slug}/course/${num}`);
  if (!student) {
    const guestLife = LIFE_MAIN && life && partOf(life)?.slug === line.slug && partOf(life)?.station === num;
    return (
      <div style={{ ...lineVars(line), display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <StationRunner
          lesson={lessonForPage(lesson, GUEST, 1)}
          line={{ slug: line.slug, name: line.name, color: line.color, colorInk: line.colorInk, enName: line.enName }}
          station={{ name: mod.station, code: line.enName.toUpperCase() }}
          studentId={GUEST}
          attempt={1}
          goal={null}
          mode="station"
          guest
          continueHref={guestLife ? "/signup?next=/life" : "/signup"}
          continueLabel={guestLife ? "免費註冊，繼續你的人生" : "免費註冊，存下這次的成績"}
          initialHook={sanitizeHook(lesson.hook.options, hook)}
          design={{ stationName: mod.station, kicker: `${line.name} · 單元 1 / ${line.stationModules.length + 1}`, exitHref: guestLife ? "/life/start" : `/line/${line.slug}`, howTo: true }}
        />
      </div>
    );
  }

  const stop = nextStopAfter(line, num, effectiveMode(student.mode));
  const profile = readProfile(student.profile);
  const [tries, results] = await Promise.all([countTaskAttempts(student.id, lesson.task.id), getTaskResults(student.id).catch(() => [])]);
  const attempt = tries + 1;
  // 10 FLOW-2: the how-to lines on a student's first 3 stations only.
  const otherStations = new Set(results.filter((r) => r.station_id !== null && r.task_set_id !== lesson.task.id).map((r) => r.task_set_id));
  const howTo = otherStations.size < 3;
  const index = line.stationModules.indexOf(num) + 1;
  // 2026-11-13 錯題夾: ?review=1 asks only what the latest attempt missed.
  const latest = results.filter((r) => r.task_set_id === lesson.task.id).sort((a, b) => b.attempt - a.attempt)[0];
  const redo = review === "1" && latest ? reviewRedo(lesson, latest, profile.writes) : null;
  // The line's last module runs at /end when it is a task set (06 G0).
  const last = /\/simulation$/.test(stop.href);
  // 人生: a chapter part plays this station and comes back to the chapter.
  const lifePart = LIFE_MAIN && life ? partOf(life) : undefined;
  const lifeHref = lifePart && lifePart.slug === line.slug && lifePart.station === num ? `/life/chapter/${encodeURIComponent(lifePart.key)}` : null;
  const nextHref = last && FLOW_V2 && line.sim.taskEnd ? `/line/${line.slug}/end` : stop.href.replace(/^\/line\/([^/]+)\/course\//, "/line/$1/station/");
  return (
    <div style={{ ...lineVars(line), display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
    <StationRunner
      lesson={lessonForPage(lesson, student.id, attempt)}
      line={{ slug: line.slug, name: line.name, color: line.color, colorInk: line.colorInk, enName: line.enName }}
      station={{ name: mod.station, code: line.enName.toUpperCase() }}
      studentId={student.id}
      attempt={attempt}
      goal={profile.goal ? { amount: profile.goal.amount, months: profile.goal.months } : null}
      mode="station"
      // 2026-11-12: a module leads to the next module (the last one to the
      // course's final). With the life simulation on, a month comes between
      // (10 FLOW-4).
      // 組隊: when the page was opened, signed for this student and task
      // (the server works out the time on the station from it).
      openToken={openTokenFor(student.id, lesson.task.id)}
      lifeKey={lifeHref && lifePart ? lifePart.key : undefined}
      continueHref={lifeHref ?? (redo ? "/review" : LIFE_SIM && lesson.lifeGameTurn ? "/turn" : nextHref)}
      continueLabel={lifeHref ? "回到人生" : redo ? "回錯題夾" : LIFE_SIM ? undefined : last ? "前往期末" : "下一個單元"}
      initialRedo={redo}
      unitTourSeen={{ unit: seenVersionOf(profile, "unit"), check: seenVersionOf(profile, "check") }}
      initialHook={sanitizeHook(lesson.hook.options, hook)}
      design={{ stationName: mod.station, kicker: `${line.name} · 單元 ${index} / ${line.stationModules.length + 1}${redo ? " · 複習" : ""}`, exitHref: lifeHref ?? (redo ? "/review" : `/line/${line.slug}`), readingHref: `/line/${line.slug}/course/${num}?read=1`, foldExpert: line.stationModules.indexOf(num) > 0, howTo, briefEnd: !!(lifeHref && lifePart?.brief) }}
    />
    </div>
  );
}
