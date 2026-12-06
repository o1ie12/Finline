import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeHome } from "@/components/life/LifeHome";
import { LifeShell } from "@/components/life/ui/LifeShell";
import s from "@/components/life/home.module.css";
import { readAvatar } from "@/lib/avatar";
import { getDailyActivity, getStudentBadges } from "@/lib/db";
import { LIFE_MAIN } from "@/lib/flags";
import { badgeNotices } from "@/lib/ledger/server";
import { currentGuestLife, readGuestCookie } from "@/lib/lifeGame/guestServer";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { CHAPTERS } from "@/lib/lifeGame/chapters";
import { EMPLOYER, lifeView } from "@/lib/lifeGame/lifeView";
import { getModule } from "@/lib/modules";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";
import { streakFrom, taipeiDay } from "@/lib/streak";

export const metadata: Metadata = { title: "人生" };

/**
 * Today and the first day the streak looks back to, in Taipei time. Read
 * once per request: this page is rendered on the server for each visit, so
 * reading the clock here is the point, not a render side effect.
 */
function streakDays(): { since: string; today: string } {
  const now = new Date();
  return { since: taipeiDay(new Date(now.getTime() - 400 * 86400_000)), today: taipeiDay(now) };
}

/** 早安 / 午安 / 晚安 by the hour in Taipei, read once for this visit. */
function greetingNow(): string {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Taipei" }).format(new Date()));
  return h >= 5 && h < 11 ? "早安" : h >= 11 && h < 18 ? "午安" : "晚安";
}

/** 人生 home (NEXT_PUBLIC_LIFE_MAIN): one life, from 高二 on. */
export default async function LifePage({ searchParams }: { searchParams: Promise<{ welcome?: string; first?: string; trial?: string }> }) {
  if (!LIFE_MAIN) notFound();
  const params = await searchParams;
  const student = await getCurrentStudent().catch(() => null);
  // A guest plays their first two months here (lib/lifeGame/guest.ts); without a life yet, they start one.
  if (!student) {
    const guest = await currentGuestLife();
    if (!guest) redirect("/life/start");
    return (
      <LifeShell className={s.page}>
        <LifeHome initial={guest.view} avatar={guest.avatar} employer={EMPLOYER} guest autoStart={params.first === "1"} greeting={greetingNow()} />
      </LifeShell>
    );
  }
  // B5: the first signed-in load with a guest life on this device carries it over (or, D8, drops it).
  if (await readGuestCookie()) redirect("/api/life/guest/claim");
  const life = await loadLife(student);
  if ("error" in life) {
    if (life.error === "stale") redirect("/life");
    throw new Error(`life load failed: ${life.error}`);
  }
  if (!life.story.onboarded) redirect("/life/start");
  const avatar = readAvatar(student.avatar) ?? skipAvatar(student.name);
  const view = lifeView(life.state, life.ctx, life.story, { stationsDone: life.stationsDone });
  // The streak, as the old 今天 page counted it: days with at least one action, in Taipei time.
  const days = streakDays();
  const [activity, badges, earned] = await Promise.all([
    getDailyActivity(student.id, days.since).catch(() => []),
    badgeNotices(student.id, life.story),
    getStudentBadges(student.id).catch(() => []),
  ]);
  const streak = streakFrom(
    activity.filter((a) => a.actions > 0).map((a) => a.day),
    days.today,
  );
  // The next chapter part's lesson length, for its card.
  const main = view.main;
  const nextPart = main.kind === "chapter" ? CHAPTERS.flatMap((c) => c.parts).find((x) => x.key === main.key) : undefined;
  const minutes = nextPart ? (getModule(nextPart.station)?.minutes ?? null) : null;
  return (
    <LifeShell className={s.page}>
      <LifeHome initial={view} avatar={avatar} employer={EMPLOYER} streak={streak} nextMinutes={minutes} welcome={params.welcome === "1"} autoStart={params.first === "1"} badges={badges} trialDropped={params.trial === "dropped"} greeting={greetingNow()} badgeCount={earned.length} />
    </LifeShell>
  );
}
