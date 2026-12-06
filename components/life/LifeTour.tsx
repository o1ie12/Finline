"use client";

/**
 * 人生 home tour: a spotlight walks through the screen one part at a time
 * (the life strip, the character, the money, the skills, the phone, the
 * route, the main button). It opens on a first visit and from 「怎麼玩」.
 * Parts are found by `data-tour`; a step whose part isn't on screen shows
 * its card in the middle. Esc or 跳過 closes it. No motion under reduced
 * motion.
 */
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import s from "./lifeTour.module.css";

export interface TourStep {
  /** The `data-tour` value of the part to light up; null for a card in the middle. */
  target: string | null;
  title: string;
  body: string;
}

type Box = { top: number; left: number; width: number; height: number };

const PAD = 8;
const GAP = 12;
/** Room the card needs above or below the part before it goes elsewhere. */
const ROOM = 230;

export function LifeTour({
  steps,
  open,
  finishLabel,
  onFinish,
  onSkip,
}: {
  steps: TourStep[];
  open: boolean;
  finishLabel: string;
  onFinish: () => void;
  onSkip: () => void;
}) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [view, setView] = useState({ w: 0, h: 0 });
  const reduce = useReducedMotion();
  const card = useRef<HTMLDivElement>(null);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;

  // Each time the tour opens it starts at the first step. Set while
  // rendering, when `open` turns true (React's pattern for state that
  // follows a prop), not in an effect after the paint.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setI(0);
  }

  // Bring the part into view when the step changes.
  useEffect(() => {
    if (!open || !step.target) return;
    visibleTarget(step.target)?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [open, i, step.target, reduce]);

  // Follow the part while it scrolls or the window changes size.
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let seen = "";
    const tick = () => {
      const el = step.target ? visibleTarget(step.target) : null;
      const r = el?.getBoundingClientRect();
      const b = r && r.width > 0 && r.height > 0 ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
      const key = b ? `${Math.round(b.top)},${Math.round(b.left)},${Math.round(b.width)},${Math.round(b.height)}` : "none";
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (key + w + h !== seen) {
        seen = key + w + h;
        setBox(b);
        setView({ w, h });
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [open, step.target]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip();
      if (e.key === "ArrowRight" && !last) setI((n) => n + 1);
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onSkip, last]);

  useEffect(() => {
    if (open) card.current?.querySelector<HTMLButtonElement>("[data-next]")?.focus({ preventScroll: true });
  }, [open, i]);

  if (!open) return null;

  // The card goes under the part, else over it, else at the bottom of the screen.
  const width = Math.min(360, view.w - 32);
  let place: React.CSSProperties;
  if (!box) place = { top: "50%", left: "50%", transform: "translate(-50%, -50%)", width };
  else {
    const left = Math.max(16, Math.min(box.left, view.w - width - 16));
    if (view.h - (box.top + box.height) >= ROOM) place = { top: box.top + box.height + GAP, left, width };
    else if (box.top >= ROOM) place = { bottom: view.h - box.top + GAP, left, width };
    else place = { bottom: 16, left, width };
  }

  return (
    <div className={s.layer} data-moving={reduce ? undefined : "1"}>
      {/* Catches taps, so the page under the tour can't be pressed by accident. */}
      <div className={s.catch} aria-hidden />
      {box ? (
        <div className={s.hole} style={{ top: box.top, left: box.left, width: box.width, height: box.height }} aria-hidden />
      ) : (
        <div className={s.dim} aria-hidden />
      )}
      <div ref={card} className={s.card} style={place} role="dialog" aria-modal="true" aria-labelledby="life-tour-title" aria-describedby="life-tour-body">
        <p className={s.count}>
          {i + 1} / {steps.length}
        </p>
        <h2 id="life-tour-title" className={s.title}>
          {step.title}
        </h2>
        <p id="life-tour-body" className={s.body}>
          {step.body}
        </p>
        <div className={s.dots} aria-hidden>
          {steps.map((_, n) => (
            <span key={n} className={s.dot} data-on={n === i ? "1" : undefined} />
          ))}
        </div>
        <div className={s.actions}>
          <button type="button" className={s.skip} onClick={onSkip}>
            跳過
          </button>
          {i > 0 ? (
            <button type="button" className={s.back} onClick={() => setI((n) => n - 1)}>
              上一步
            </button>
          ) : null}
          <button type="button" className={s.next} data-next onClick={() => (last ? onFinish() : setI((n) => n + 1))}>
            {last ? finishLabel : "下一步"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Phase E: the first part with this name that is on screen (the phone's latest messages and the desktop's handset share one). */
function visibleTarget(name: string): Element | null {
  return [...document.querySelectorAll(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0) ?? null;
}
