import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PracticeShelf } from "@/components/practice/PracticeShelf";
import { loadShelf } from "@/components/practice/loadShelf";
import g from "@/components/games/games.module.css";
import b from "@/components/ui/board.module.css";
import { OPEN_GAMES } from "@/content/games";
import { lineVars } from "@/lib/design/lineVars";
import { TABS_V2 } from "@/lib/flags";
import { getLine } from "@/lib/lines";
import { pageMeta } from "@/lib/pageMeta";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = pageMeta({
  title: "遊戲",
  description: "不用帳號就能玩的理財遊戲：先判讀一連串訊息，看看哪些是詐騙。",
  path: "/games",
});

/**
 * 遊戲 (rebuild Phase 2, NEXT_PUBLIC_TABS_V2): the tab that was 練習, open to
 * a visitor. A visitor sees the games that run with no account
 * (content/games.ts); a student also sees the shelf 練習 showed, by the same
 * rules (components/practice/loadShelf.ts). 組隊 opens from here (跟朋友比).
 * The full catalogue, every game open, is Phase 4.
 */
export default async function GamesPage() {
  if (!TABS_V2) notFound();
  const student = await getCurrentStudent().catch(() => null);
  const shelf = student ? await loadShelf(student) : null;
  return (
    <div className={b.page}>
      <div className={b.inner}>
        <header className={b.head}>
          <h1 className={b.title}>遊戲</h1>
          <p className={b.lede}>{student ? "每次情況都不一樣，結果不會改變你的人生。" : "不用帳號就能玩。玩完會看到發生了什麼事。"}</p>
        </header>
        <ul className={g.rows}>
          {OPEN_GAMES.map((game) => {
            const line = getLine(game.line);
            return (
              <li key={game.id}>
                <Link href={game.href} className={g.row} style={line ? lineVars(line) : undefined}>
                  <span className={g.mark} aria-hidden="true" />
                  <span className={g.words}>
                    <b>{game.title}</b>
                    <span>{game.hook}</span>
                  </span>
                  <span className={g.go}>玩</span>
                </Link>
              </li>
            );
          })}
          {shelf?.started ? null : (
            <li>
              <Link href="/life/start" className={g.row}>
                <span className={g.mark} aria-hidden="true" />
                <span className={g.words}>
                  <b>開始你的人生</b>
                  <span>每個月領薪水、繳帳單，做自己的決定。</span>
                </span>
                <span className={g.go}>開始</span>
              </Link>
            </li>
          )}
          <li>
            <Link href={student ? "/groups" : "/signup?next=/groups"} className={g.row}>
              <span className={g.mark} aria-hidden="true" />
              <span className={g.words}>
                <b>跟朋友比</b>
                <span>{student ? "開一個隊，或用組隊碼加入。" : "有帳號才能組隊。開一個隊，或用組隊碼加入。"}</span>
              </span>
              <span className={g.go}>組隊</span>
            </Link>
          </li>
        </ul>
        {shelf ? (
          <>
            <h2 className={b.groupTitle}>更多遊戲</h2>
            <p className={b.groupBlurb}>在人生或課程裡遇過的，都可以在這裡重玩。</p>
            <PracticeShelf met={shelf.met} locked={shelf.locked} endHref={shelf.endHref} noLife={false} />
          </>
        ) : null}
      </div>
    </div>
  );
}
