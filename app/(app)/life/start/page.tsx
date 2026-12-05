import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeStart } from "@/components/life/LifeStart";
import { LifeShell } from "@/components/life/ui/LifeShell";
import s from "@/components/life/home.module.css";
import { DEFAULT_AVATAR, readAvatar } from "@/lib/avatar";
import { LIFE_MAIN } from "@/lib/flags";
import { CHAPTER_PARTS } from "@/lib/lifeGame/chapters";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { VOCATIONAL_DEPTS } from "@/lib/lifeGame/story";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "開始你的人生" };

/** 人生 first run: the character, a nickname, which school. Then the home screen, with one card on what it is. */
export default async function LifeStartPage() {
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  const first = CHAPTER_PARTS[0];
  const firstHref = `/life/chapter/${encodeURIComponent(first.key)}`;
  if (!student) {
    // Phase 4: a guest plays the first chapter's station (an open lesson) and signs up after.
    return (
      <LifeShell className={s.page}>
        <LifeStart
          initial={DEFAULT_AVATAR}
          hasCharacter={false}
          depts={[...VOCATIONAL_DEPTS]}
          firstHref={firstHref}
          guestStationHref={`/line/${first.slug}/station/${first.station}?life=${encodeURIComponent(first.key)}`}
        />
      </LifeShell>
    );
  }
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
        firstHref="/life?welcome=1"
      />
    </LifeShell>
  );
}
