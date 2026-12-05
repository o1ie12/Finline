/**
 * The landing's line card, shared (2026-12-05): a white card with the line's
 * colour along its top edge, the line code chip, the name, a line of what it
 * is, the track with a dot per stop (filled once done, the terminal square),
 * the two ends, and an action with the docked arrow. Used by 練習 and 課程
 * so the app and the landing read as one product.
 */
import Link from "next/link";
import { lineLetters } from "@/lib/design/lineCode";
import { lineVars } from "@/lib/design/lineVars";
import type { LineMeta } from "@/lib/lines";
import { Dock, Roll } from "./Roll";
import c from "./trackCard.module.css";

export function TrackCard({
  line,
  href,
  promise,
  stops,
  done = 0,
  ends,
  meta,
  action,
  state,
}: {
  line: LineMeta;
  href: string;
  promise: string;
  stops: number;
  done?: number;
  ends: [string, string];
  meta?: string;
  action: string;
  /** "now" marks the card the student is on. */
  state?: "done" | "now";
}) {
  return (
    <Link href={href} className={c.card} style={lineVars(line)} data-state={state}>
      <span className={c.name}>
        <span className={c.code}>{lineLetters(line)}</span>
        {line.name}
        {state === "done" ? <span className={c.flag}>完成</span> : state === "now" ? <span className={c.flag}>進行中</span> : null}
      </span>
      <span className={c.promise}>{promise}</span>
      <span className={c.track} aria-hidden>
        <span className={c.bar} />
        <span className={c.dots}>
          {Array.from({ length: stops }, (_, i) => (
            <span key={i} data-done={i < done || undefined} data-terminal={i === stops - 1 || undefined} />
          ))}
        </span>
      </span>
      <span className={c.ends}>
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </span>
      <span className={c.foot}>
        {meta ? <span className={c.meta}>{meta}</span> : <span />}
        <span className={c.go}>
          <Roll>{action}</Roll>
          <Dock />
        </span>
      </span>
    </Link>
  );
}
