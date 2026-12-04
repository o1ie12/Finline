import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeStart } from "@/components/life/LifeStart";
import { LifeShell } from "@/components/life/ui/LifeShell";
import s from "@/components/life/home.module.css";
import { readAvatar } from "@/lib/avatar";
import { LIFE_MAIN } from "@/lib/flags";
import { CHAPTER_PARTS } from "@/lib/lifeGame/chapters";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { VOCATIONAL_DEPTS } from "@/lib/lifeGame/story";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "開始你的人生" };

/** 人生 first run: the character, a nickname, which school. Then straight into the first chapter. */
export default async function LifeStartPage() {
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup?next=/life/start");
  const life = await loadLife(student);
  if ("error" in life) throw new Error(`life load failed: ${life.error}`);
  if (life.story.onboarded) redirect("/life");
  const avatar = readAvatar(student.avatar);
  const first = CHAPTER_PARTS[0];
  return (
    <LifeShell className={s.page}>
      <LifeStart
        initial={avatar ?? skipAvatar(student.name)}
        hasCharacter={!!avatar}
        depts={[...VOCATIONAL_DEPTS]}
        firstHref={`/life/chapter/${encodeURIComponent(first.key)}`}
      />
    </LifeShell>
  );
}
