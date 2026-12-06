"use client";

/**
 * 人生 home: the birthday line (2026-12-06). One station per birthday, like a
 * metro line on the wall: the years behind in solid ink, the current age as
 * the station you are at, ringed in the next line's colour, and the years
 * ahead dashed. A past birthday is a button: hover, focus or tap shows that
 * year's best decision and the one to redo (the same words as the birthday
 * card). Changes are plain ink, never red or green (lib/lifeGame/birthdayLine.ts).
 *
 * On the wall the line has the room's middle to stay clear of (the hanging
 * lamp), so it keeps as many stations as fit: the years ahead go first, then
 * the oldest. On a phone (`compact`) it keeps them all and scrolls sideways.
 */
import { useEffect, useId, useRef, useState } from "react";
import { birthdayStations, fitStations, stopWidth } from "@/lib/lifeGame/birthdayLine";
import type { LifeView } from "@/lib/lifeGame/lifeView";
import s from "./birthdayLine.module.css";

export function BirthdayLine({ view, ring, compact = false }: { view: LifeView; ring: string; compact?: boolean }) {
  const [room, setRoom] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const all = birthdayStations(view);
  const stations = compact || room === null ? all : fitStations(all, room);
  const [open, setOpen] = useState<number | null>(null);
  const root = useRef<HTMLOListElement>(null);
  const tipId = useId();

  useEffect(() => {
    const el = wrap.current;
    if (compact || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setRoom(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);

  // Tap outside or Esc closes an open year.
  useEffect(() => {
    if (open === null) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const shown = open === null ? null : stations[open]?.year;
  const past = stations.filter((x) => x.kind !== "future").length;
  return (
    <div ref={wrap} className={s.wrap} data-compact={compact ? "1" : undefined} style={{ "--ring": ring, "--past": past, "--all": stations.length } as React.CSSProperties}>
      <ol
        ref={root}
        className={s.line}
        aria-label="生日站：每一個生日的淨資產變化"
        style={{ gridTemplateColumns: stations.map((x) => `minmax(${stopWidth(x)}px, ${x.figure ? 1.3 : 1}fr)`).join(" ") }}
      >
        {stations.map((st, i) => {
          const label = (
            <>
              <span className={s.dot} aria-hidden />
              <span className={s.age}>
                {st.age}
                <span className="sr-only"> 歲{st.kind === "now" ? "，現在" : st.kind === "future" ? "，還沒到" : ""}</span>
              </span>
              {st.figure ? (
                <span className={s.fig}>
                  {st.kind === "start" ? <span className="sr-only">開始時淨資產 </span> : <span className="sr-only">這一年淨資產 </span>}
                  {st.figure}
                </span>
              ) : null}
            </>
          );
          return (
            <li key={st.age} className={s.stop} data-kind={st.kind}>
              {st.year ? (
                <button
                  type="button"
                  className={s.hit}
                  aria-expanded={open === i}
                  aria-controls={open === i ? tipId : undefined}
                  onClick={() => setOpen(open === i ? null : i)}
                  onMouseEnter={() => setOpen(i)}
                  onMouseLeave={() => setOpen((o) => (o === i ? null : o))}
                  onFocus={() => setOpen(i)}
                  onBlur={() => setOpen((o) => (o === i ? null : o))}
                >
                  {label}
                </button>
              ) : (
                <span className={s.hit}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
      {shown ? (
        <div id={tipId} className={s.tip} role="status" style={{ "--at": open } as React.CSSProperties}>
          <p className={s.tipHead}>{shown.age} 歲那一年</p>
          <p className={s.tipRow}>
            <span>最好的決定</span>
            {shown.best ?? "—"}
          </p>
          <p className={s.tipRow}>
            <span>最想重來的</span>
            {shown.worst ?? "—"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
