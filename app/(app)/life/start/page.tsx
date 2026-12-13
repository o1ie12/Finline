import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeStart } from "@/components/life/LifeStart";
import { LifeShell } from "@/components/life/ui/LifeShell";
import s from "@/components/life/home.module.css";
import { DEFAULT_AVATAR, readAvatar } from "@/lib/avatar";
import { LIFE_MAIN, TABS_V2 } from "@/lib/flags";
import { TabFrame } from "@/components/ui/TabFrame";
import { FullScreenToggle } from "@/components/life/FullScreen";
import fs from "@/components/life/fullScreen.module.css";
import { currentGuestLife, readGuestCookie } from "@/lib/lifeGame/guestServer";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { VOCATIONAL_DEPTS } from "@/lib/lifeGame/story";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "開始你的人生" };

/**
 * 人生 first run: the character, a nickname, which school, then straight
 * into the first month on the 人生 screen (first ten minutes, Phase 1). A
 * guest plays as a guest (lib/lifeGame/guest.ts); after sign-up the server
 * carries their life into the account (app/api/life/guest/claim).
 */
export default async function LifeStartPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  if (!student) {
    // A guest who has started a life goes back to it.
    if (await currentGuestLife()) redirect("/life");
    const start = <LifeStart initial={DEFAULT_AVATAR} hasCharacter={false} depts={[...VOCATIONAL_DEPTS]} firstHref="/life?first=1" guest from={from ?? null} />;
    // The tabs stay beside the first run (owner, 2026-12-13); 全螢幕 puts them away.
    if (TABS_V2) return <TabFrame next="/life">{framed(start)}</TabFrame>;
    return <LifeShell className={s.page}>{start}</LifeShell>;
  }
  // Just signed up with a guest life on this device: the server carries it over (B5).
  if (await readGuestCookie()) redirect("/api/life/guest/claim");
  const life = await loadLife(student);
  if ("error" in life) throw new Error(`life load failed: ${life.error}`);
  if (life.story.onboarded) redirect("/life");
  const avatar = readAvatar(student.avatar);
  const start = (
    <LifeStart initial={avatar ?? skipAvatar(student.name)} hasCharacter={!!avatar} depts={[...VOCATIONAL_DEPTS]} firstHref="/life?first=1" from={from ?? null} />
  );
  if (TABS_V2) return <TabFrame>{framed(start)}</TabFrame>;
  return <LifeShell className={s.page}>{start}</LifeShell>;
}

/** The first run inside the tab frame: 全螢幕 on its own row above the form. */
function framed(start: React.ReactNode) {
  return (
    <LifeShell className={s.page}>
      <div className={fs.row}>
        <FullScreenToggle />
      </div>
      {start}
    </LifeShell>
  );
}
