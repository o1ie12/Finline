import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeStart } from "@/components/life/LifeStart";
import { LifeShell } from "@/components/life/ui/LifeShell";
import s from "@/components/life/home.module.css";
import { DEFAULT_AVATAR, readAvatar } from "@/lib/avatar";
import { LIFE_MAIN } from "@/lib/flags";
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
    return (
      <LifeShell className={s.page}>
        <LifeStart initial={DEFAULT_AVATAR} hasCharacter={false} depts={[...VOCATIONAL_DEPTS]} firstHref="/life?first=1" guest from={from ?? null} />
      </LifeShell>
    );
  }
  // Just signed up with a guest life on this device: the server carries it over (B5).
  if (await readGuestCookie()) redirect("/api/life/guest/claim");
  const life = await loadLife(student);
  if ("error" in life) throw new Error(`life load failed: ${life.error}`);
  if (life.story.onboarded) redirect("/life");
  const avatar = readAvatar(student.avatar);
  return (
    <LifeShell className={s.page}>
      <LifeStart
        initial={avatar ?? skipAvatar(student.name)}
        hasCharacter={!!avatar}
        depts={[...VOCATIONAL_DEPTS]}
        firstHref="/life?first=1"
        from={from ?? null}
      />
    </LifeShell>
  );
}
