"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { fmt, PHONE_PRICE, phoneTotal } from "../../motion/plateau";
import { relTo, tapTo } from "../../motion/Nudge";
import type { ChapterProps } from "./types";
import s from "../../landingV2.module.css";

const PLAN_BUNDLED = 999;
const PLAN_PLAIN = 399;
const TOTAL_BUNDLED = phoneTotal(PLAN_BUNDLED);
const TOTAL_PLAIN = phoneTotal(PLAN_PLAIN);
const PICKS = [
  { v: 30_000, label: "大約 3 萬", aside: "手機錢而已" },
  { v: 45_000, label: "大約 4.5 萬" },
  { v: 66_000, label: "大約 6.6 萬" },
];
const RIGHT = 66_000;
/** Segment widths on one scale: the bigger total is 100%. */
const pct = (n: number) => `${((n / TOTAL_BUNDLED) * 100).toFixed(1)}%`;

/** 03 分期: guess what the 0 元 phone costs over 36 months. */
export function ZeroDollarPhone({ onPlayed, registerHint, hand, frame, reduce }: ChapterProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const picksRef = useRef<HTMLDivElement>(null);
  const out1 = useRef<HTMLElement>(null);
  const out2 = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (picked === null || !root) return;
    const segs = root.querySelectorAll(`.${s.seg}`);
    const pairs: [HTMLElement | null, number][] = [
      [out1.current, TOTAL_BUNDLED],
      [out2.current, TOTAL_PLAIN],
    ];
    if (reduce()) {
      gsap.set(segs, { scaleX: 1 });
      pairs.forEach(([el, v]) => el && (el.textContent = `NT$${fmt(v)}`));
      return;
    }
    const ctx = gsap.context(() => {
      segs.forEach((seg, i) => gsap.to(seg, { scaleX: 1, duration: 0.9, delay: 0.15 * i, ease: "power3.out" }));
      pairs.forEach(([el, v], i) => {
        const o = { v: 0 };
        gsap.to(o, { v, duration: 1.2, delay: 0.3 + i * 0.2, ease: "power2.out", onUpdate: () => el && (el.textContent = `NT$${fmt(o.v)}`) });
      });
    }, root);
    return () => ctx.revert();
  }, [picked, reduce]);

  useEffect(() => {
    registerHint(() => {
      const bs = picksRef.current?.querySelectorAll(`.${s.btn}`);
      const h = hand.current;
      const f = frame.current;
      if (!bs || bs.length < 2 || !h || !f) return;
      const r = relTo(bs[1], f);
      const tl = gsap.timeline();
      tl.set(h, { x: r.x + r.w * 0.7, y: r.y + r.h + 40, autoAlpha: 0, scale: 1 }).to(h, { autoAlpha: 1, duration: 0.25 });
      tapTo(tl, h, r.x + r.w * 0.7, r.y + r.h / 2);
      tl.to(bs, { x: 8, duration: 0.12, yoyo: true, repeat: 1, stagger: 0.07 }, "<").to(h, { autoAlpha: 0, duration: 0.2 });
      return tl;
    });
  }, [registerHint, hand, frame]);

  const pick = (v: number) => {
    if (picked !== null) return;
    setPicked(v);
    onPlayed();
  };

  return (
    <>
      <div>
        <p className={s.k}>03 / 05 · 消費線</p>
        <h3>
          新手機 0 元帶回家。
          <br />
          36 個月總共付多少？
        </h3>
        <p className={`${s.lead} ${s.long}`}>手機 30,000 分 30 期 0 利率，但要綁 36 個月的 999 方案。猜一個。</p>
        <div ref={picksRef} className={s.picks} data-play>
          {PICKS.map((p) => (
            <button
              key={p.v}
              type="button"
              className={`${s.btn} ${picked === null ? "" : p.v === RIGHT ? s.right : s.wrong}`}
              aria-pressed={picked === p.v}
              onClick={() => pick(p.v)}
            >
              {p.label} {p.aside ? <span>{p.aside}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <div ref={rootRef} className={s.bars} aria-live="polite">
        <div className={s.barRow}>
          <span>分期＋綁 999 方案，36 個月</span>
          <div className={s.track}>
            <i className={`${s.seg} ${s.segPhone}`} style={{ width: pct(PHONE_PRICE) }} />
            <i className={`${s.seg} ${s.segPlan}`} style={{ width: pct(PLAN_BUNDLED * 36) }} />
          </div>
          <b ref={out1} className={s.num}>
            ?
          </b>
        </div>
        <div className={s.barRow}>
          <span>直接買手機＋399 方案，36 個月</span>
          <div className={s.track}>
            <i className={`${s.seg} ${s.segPhone}`} style={{ width: pct(PHONE_PRICE) }} />
            <i className={`${s.seg} ${s.segPlan}`} style={{ width: pct(PLAN_PLAIN * 36) }} />
          </div>
          <b ref={out2} className={s.num}>
            ?
          </b>
        </div>
        <p className={s.hint}>
          {picked !== null ? (
            <>
              <b className={s.hintLead}>差了 NT${fmt(TOTAL_BUNDLED - TOTAL_PLAIN)}。「0 元」是月租在付。</b>
              <br />
            </>
          ) : null}
          深色是手機，灰色是月租。數字是示意，真實方案每家不同。
        </p>
      </div>
    </>
  );
}
