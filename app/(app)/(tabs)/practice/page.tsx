import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PracticeShelf } from "@/components/practice/PracticeShelf";
import { loadShelf } from "@/components/practice/loadShelf";
import b from "@/components/ui/board.module.css";
import { LIFE_MAIN, TABS_V2 } from "@/lib/flags";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "練習" };

/**
 * 練習 (人生 Phase 3; user-flow spec D): every line's end simulation, alone,
 * with a fresh draw, outside the life. Lines the student has met (in the
 * life, in 課程, or played before) are playable; the rest wait, locked, until
 * the life reaches them or a station of them is finished in 課程. The
 * ?practice=1 on the link marks the run as practice (app/api/simulation):
 * stored in the same table, never a line completion, never read by the life.
 *
 * Rebuild Phase 2: with NEXT_PUBLIC_TABS_V2 this page is 遊戲 (/games).
 */
export default async function PracticePage() {
  if (TABS_V2) redirect("/games");
  if (!LIFE_MAIN) notFound();
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup?next=/practice");
  const shelf = await loadShelf(student);
  return (
    <div className={b.page}>
      <div className={b.inner}>
        <header className={b.head}>
          <h1 className={b.title}>練習</h1>
          <p className={b.lede}>你在人生裡遇過的遊戲，都可以在這裡重玩。每次情況都不一樣，結果不會改變你的人生。</p>
        </header>
        <PracticeShelf met={shelf.met} locked={shelf.locked} endHref={shelf.endHref} noLife={!shelf.started} />
      </div>
    </div>
  );
}
