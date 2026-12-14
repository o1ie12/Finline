"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { cupTotal, fmt } from "../../motion/plateau";
import { relTo } from "../../motion/Nudge";
import type { ChapterProps } from "./types";
import s from "../../landingV2.module.css";

const PRICE = { min: 40, max: 120, step: 5, start: 65 };
const CUPS = { min: 1, max: 14, start: 7 };

/** 02 一杯手搖: two sliders, a plain sum to 18, 22 and 30. */
export function CupMath({ onPlayed, registerHint, hand, frame, reduce }: ChapterProps) {
  const [price, setPrice] = useState(PRICE.start);
  const [cups, setCups] = useState(CUPS.start);
  const priceRef = useRef<HTMLInputElement>(null);
  const shown = useRef({ a: cupTotal(PRICE.start, CUPS.start, 22), b: cupTotal(PRICE.start, CUPS.start, 18), c: cupTotal(PRICE.start, CUPS.start, 30) });
  const outA = useRef<HTMLDivElement>(null);
  const outB = useRef<HTMLElement>(null);
  const outC = useRef<HTMLElement>(null);
  // The nudge moves the slider; that does not count as playing.
  const nudging = useRef(false);

  useEffect(() => {
    const target = { a: cupTotal(price, cups, 22), b: cupTotal(price, cups, 18), c: cupTotal(price, cups, 30) };
    const paint = () => {
      if (outA.current) outA.current.textContent = `NT$${fmt(shown.current.a)}`;
      if (outB.current) outB.current.textContent = fmt(shown.current.b);
      if (outC.current) outC.current.textContent = fmt(shown.current.c);
    };
    if (reduce()) {
      shown.current = target;
      paint();
      return;
    }
    const tw = gsap.to(shown.current, { ...target, duration: 0.5, ease: "power2.out", overwrite: true, onUpdate: paint });
    return () => {
      tw.kill();
    };
  }, [price, cups, reduce]);

  const onInput = (set: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(Number(e.target.value));
    if (!nudging.current) onPlayed();
  };

  // The nudge: drag the price thumb 30% right and back; the numbers really move.
  useEffect(() => {
    registerHint(() => {
      const inp = priceRef.current;
      const h = hand.current;
      const f = frame.current;
      if (!inp || !h || !f) return;
      const r = relTo(inp, f);
      const o = { v: Number(inp.value) };
      const start = o.v;
      const apply = () => {
        nudging.current = true;
        setPrice(Math.round(o.v / PRICE.step) * PRICE.step);
      };
      const x0 = r.x + ((start - PRICE.min) / (PRICE.max - PRICE.min)) * r.w;
      const tl = gsap.timeline({ onComplete: () => (nudging.current = false), onInterrupt: () => (nudging.current = false) });
      tl.set(h, { x: x0, y: r.y + r.h / 2, autoAlpha: 0, scale: 1 })
        .to(h, { autoAlpha: 1, duration: 0.25 })
        .to(h, { scale: 0.85, duration: 0.15 })
        .to(h, { x: x0 + r.w * 0.3, duration: 0.8, ease: "power2.inOut" })
        .to(o, { v: Math.min(PRICE.max, start + 25), duration: 0.8, ease: "power2.inOut", onUpdate: apply }, "<")
        .to(h, { x: x0, duration: 0.6, ease: "power2.inOut" })
        .to(o, { v: start, duration: 0.6, ease: "power2.inOut", onUpdate: apply }, "<")
        .to(h, { autoAlpha: 0, scale: 1, duration: 0.2 });
      return tl;
    });
  }, [registerHint, hand, frame]);

  return (
    <>
      <div>
        <p className={s.k}>02 / 05 · 消費線</p>
        <h3>
          每天一杯手搖，
          <br />
          到 22 歲是多少？
        </h3>
        <p className={`${s.lead} ${s.long}`}>不是叫你不要喝。是讓你知道它多少錢。拉拉看。</p>
        <div className={s.cups} data-play>
          <label htmlFor="lvPrice">
            一杯 <span className={s.num}>NT${price}</span>
          </label>
          <input
            ref={priceRef}
            id="lvPrice"
            type="range"
            min={PRICE.min}
            max={PRICE.max}
            step={PRICE.step}
            value={price}
            onChange={onInput(setPrice)}
            aria-valuetext={`一杯 ${price} 元`}
          />
          <label htmlFor="lvCups">
            一週 <span className={s.num}>{cups} 杯</span>
          </label>
          <input id="lvCups" type="range" min={CUPS.min} max={CUPS.max} value={cups} onChange={onInput(setCups)} aria-valuetext={`一週 ${cups} 杯`} />
        </div>
      </div>
      <div aria-live="polite">
        <p className={s.eyebrow}>16 歲喝到 22 歲</p>
        <div ref={outA} className={s.big22}>
          NT${fmt(cupTotal(PRICE.start, CUPS.start, 22))}
        </div>
        <div className={s.cmp}>
          <span>
            到 18 歲<b ref={outB}>{fmt(cupTotal(PRICE.start, CUPS.start, 18))}</b>
          </span>
          <span>
            到 30 歲<b ref={outC}>{fmt(cupTotal(PRICE.start, CUPS.start, 30))}</b>
          </span>
        </div>
        <p className={s.hint}>一週杯數 × 價格 × 52 週，單純加總，沒有算利息。</p>
      </div>
    </>
  );
}
