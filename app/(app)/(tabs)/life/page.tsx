import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LifeHome } from "@/components/life/LifeHome";
import { LifeShell } from "@/components/life/ui/LifeShell";
import s from "@/components/life/home.module.css";
import { readAvatar } from "@/lib/avatar";
import { LIFE_MAIN } from "@/lib/flags";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { EMPLOYER, lifeView } from "@/lib/lifeGame/lifeView";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "人生" };

/** 人生 home (NEXT_PUBLIC_LIFE_MAIN): one life, from 高二 on. */
export default async function LifePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  // Phase 4: a guest starts the life and plays the first chapter before signing up.
  if (!student) redirect("/life/start");
  const life = await loadLife(student);
  if ("error" in life) {
    if (life.error === "stale") redirect("/life");
    throw new Error(`life load failed: ${life.error}`);
  }
  if (!life.story.onboarded) redirect("/life/start");
  const avatar = readAvatar(student.avatar) ?? skipAvatar(student.name);
  return (
    <LifeShell className={s.page}>
      <LifeHome initial={lifeView(life.state, life.ctx, life.story)} avatar={avatar} employer={EMPLOYER} welcome={(await searchParams).welcome === "1"} />
    </LifeShell>
  );
}
