"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { TrackCard } from "@/components/ui/TrackCard";
import b from "@/components/ui/board.module.css";
import { lineVars } from "@/lib/design/lineVars";
import { endStation, getLine, type LineSlug } from "@/lib/lines";
import { lineStats } from "@/lib/lineStats";
import { getModule } from "@/lib/modules";
import type { ShelfLine } from "@/lib/practiceShelf";
import { track } from "@/lib/track";
import p from "./practice.module.css";

/**
 * 練習's shelf (user-flow spec D): the lines met, playable, then the lines
 * the life has not reached yet, locked. A locked card opens a sheet that
 * points to the course, where finishing a station unlocks the line here.
 */
export function PracticeShelf({ met, locked, endHref, noLife }: { met: ShelfLine[]; locked: ShelfLine[]; endHref: Record<string, string>; noLife: boolean }) {
  const [asking, setAsking] = useState<LineSlug | null>(null);
  const askingLine = asking ? getLine(asking) : null;
  return (
    <>
      {noLife ? (
        <Link href="/life/start" className={p.noLife}>
          <span className={p.noLifeTitle}>你的人生還沒開始</span>
        </Link>
      ) : null}
      <ul className={b.grid}>
        {met.map((l) => {
          const line = getLine(l.slug)!;
          const end = endStation(line);
          const { stations } = lineStats(line);
          return (
            <li key={l.slug} onClickCapture={() => track("practice_play", { line: l.slug })}>
              <TrackCard
                line={line}
                href={endHref[l.slug]}
                promise={end.title}
                stops={stations}
                ends={[getModule(line.stationModules[0])?.station ?? "", end.name]}
                meta={l.best ? `最好 ${l.best.score} / ${l.best.total}` : `${stations} 站，終點重玩`}
                action="開始練習"
              />
            </li>
          );
        })}
        {locked.map((l) => {
          const line = getLine(l.slug)!;
          return (
            <li key={l.slug}>
              <button
                type="button"
                className={p.locked}
                style={lineVars(line)}
                onClick={() => {
                  track("practice_locked_tap", { line: l.slug });
                  setAsking(l.slug);
                }}
              >
                <span className={p.name}>
                  <span className={p.ring} aria-hidden="true" />
                  {line.name}
                </span>
                <span className={p.when}>在人生裡遇到才會開 · {l.when}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {askingLine ? (
        <Sheet label="想現在就玩？" onClose={() => setAsking(null)}>
          <h2 className={p.sheetTitle}>想現在就玩？</h2>
          <p className={p.sheetBody}>這一條也可以在課程裡先上，上完就會解鎖。</p>
          <div className={p.sheetActions}>
            <Button href={`/line/${askingLine.slug}`}>去課程</Button>
            <SheetClose>好</SheetClose>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
