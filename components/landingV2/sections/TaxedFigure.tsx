"use client";

import { useRef } from "react";
import gsap from "gsap";
import { SOURCES } from "@/content/sources";
import { fmt } from "../motion/plateau";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import { HERO_PAYSLIP } from "./heroWalk/atlas";
import s from "../landingV2.module.css";

/** Band edges in % of the figure height (spec 6.2). */
const EDGES = [0, 20, 36, 48, 62, 64, 82, 84, 100];
const DIGITS = "0123456789".split("");

function Figure({ text }: { text: string }) {
  return (
    <>
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className={s.dg}>
            <span>
              {DIGITS.map((d) => (
                <i key={d}>{d}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </>
  );
}

/** 2. The taxed figure: 8,200 loses a slice to 勞保 and heals as 7,912 (spec 6.2). */
export function TaxedFigure() {
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);
  const slip = HERO_PAYSLIP;
  const from = fmt(slip.gross);
  const to = fmt(slip.net);
  // The two strings must line up digit for digit (same length, comma in place).
  const sameShape = from.length === to.length;

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const q = gsap.utils.selector(root);
    const ctx = gsap.context(() => {
      const bands = q(`.${s.band}`) as HTMLElement[];
      const chips = q(`.${s.chip}`) as HTMLElement[];
      const fig = q(`.${s.figure}`)[0] as HTMLElement;
      const colsAt = (i: number) => bands.map((b) => (b.children[i] as HTMLElement | undefined)?.firstElementChild).filter(Boolean) as Element[];
      const setDigits = (str: string) =>
        [...str].forEach((ch, i) => {
          if (/\d/.test(ch)) gsap.set(colsAt(i), { yPercent: -Number(ch) * 10 });
        });
      setDigits(from);
      const net = q(`.${s.netlbl}`);
      if (motion.reduce() || !sameShape) {
        setDigits(to);
        gsap.set([chips, net], { autoAlpha: 1 });
        return;
      }
      const tl = gsap.timeline({ scrollTrigger: { trigger: root, start: "top top", end: "+=260%", pin: true, scrub: 0.6 } });
      tl.to(bands[2], { x: "46vw", y: "34vh", rotate: 9, duration: 0.18, ease: "power2.in" }, 0.08)
        .to(bands[2], { autoAlpha: 0, duration: 0.05 }, 0.22)
        .fromTo(chips[0], { autoAlpha: 0, y: -40, scale: 0.8 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.06, ease: "back.out(2)" }, 0.22)
        .to(bands.slice(3), { yPercent: -12, duration: 0.1, ease: "power3.inOut" }, 0.26)
        .to(bands[4], { x: "7vw", duration: 0.05, ease: "power2.out" }, 0.38)
        .to(bands[4], { x: 0, duration: 0.05, ease: "back.in(3)" }, 0.43)
        .fromTo(chips[1], { autoAlpha: 0, y: -30 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.42)
        .to(bands[6], { x: "-6vw", duration: 0.05, ease: "power2.out" }, 0.5)
        .to(bands[6], { x: 0, duration: 0.05, ease: "back.in(3)" }, 0.55)
        .fromTo(chips[2], { autoAlpha: 0, y: -30 }, { autoAlpha: 1, y: 0, duration: 0.05 }, 0.54);
      [...to].forEach((ch, i) => {
        if (/\d/.test(ch)) tl.to(colsAt(i), { yPercent: -Number(ch) * 10, duration: 0.14, ease: "power3.inOut" }, 0.6 + i * 0.02);
      });
      // Heal: the cut closes up and the number is one clean figure again.
      tl.set(bands[2], { x: 0, y: 0, rotate: 0 }, 0.76)
        .to(bands.slice(3), { yPercent: 0, duration: 0.07, ease: "back.out(2.2)" }, 0.76)
        .to(bands[2], { autoAlpha: 1, duration: 0.04 }, 0.77)
        .fromTo(fig, { scale: 1 }, { scale: 1.03, duration: 0.03, yoyo: true, repeat: 1, ease: "power2.out", transformOrigin: "0 100%" }, 0.8)
        .fromTo(net, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.06 }, 0.84)
        .to({}, { duration: 0.01 }, 0.99);
    }, root);
    return () => ctx.revert();
  }, [motion, from, to, sameShape]);

  const src = SOURCES.laborPremium;
  return (
    <section id="tax" className={s.taxSec} aria-labelledby="taxH">
      <div ref={ref} className={s.tx}>
        <p className={s.eyebrow}>你的第一張薪資單</p>
        <h2 id="taxH" className={s.txH}>
          時薪 205，週末做 {slip.hours} 小時。
          <br />
          老闆說的是這個數字：
        </h2>
        <div className={s.figure} role="img" aria-label={`${from} 扣掉勞保 ${slip.labor} 之後，實領 ${to}`}>
          {EDGES.slice(0, -1).map((top, b) => (
            <div key={b} className={s.band} aria-hidden="true" style={{ clipPath: `inset(calc(${top}% - ${b ? 1 : 0}px) -5% ${100 - EDGES[b + 1]}% -5%)` }}>
              <Figure text={from} />
            </div>
          ))}
        </div>
        <div className={s.chips}>
          <div className={s.chip}>
            <span>勞保自付</span>
            <b className={s.num}>− {fmt(slip.labor)}</b>
          </div>
          <div className={s.chip}>
            <span>健保（跟家人一起保）</span>
            <b className={s.num}>{fmt(slip.health)}</b>
          </div>
          <div className={s.chip}>
            <span>勞退自提 0%</span>
            <b className={s.num}>{fmt(slip.pensionSelf)}</b>
          </div>
        </div>
        <div className={s.netlbl}>
          實際進你帳戶的。
          <small>依 2027 年 1 月 1 日起的費率試算。週末時數為示意。</small>
          <small className={s.src}>
            資料：
            <a href={src.url} target="_blank" rel="noopener noreferrer">
              {src.issuer}〈{src.title}〉
            </a>
          </small>
        </div>
      </div>
    </section>
  );
}
