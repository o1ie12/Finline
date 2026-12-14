"use client";

import { useRef } from "react";
import gsap from "gsap";
import { CLASS_NICKS, PRE_POST } from "../data";
import { heatLevel } from "../motion/plateau";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import s from "../landingV2.module.css";

const UNITS = 12;
/** Four shades, dark cell to amber (classes, so the theme pass owns the colors). */
const shade = (v: number) => (v > 0.85 ? s.h3 : v > 0.6 ? s.h2 : v > 0.35 ? s.h1 : s.h0);

/** 7. Teachers (spec 6.7): a dashboard mock. 畫面示意，數字是假資料。 */
export function Teachers() {
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const q = gsap.utils.selector(root);
    const cells = q(`.${s.heat} i`) as HTMLElement[];
    const pp = q(`.${s.pp}`) as HTMLElement[];
    const fill = (p: number) =>
      cells.forEach((c, k) => {
        const lit = p * 14 > k % UNITS;
        c.className = lit ? shade(heatLevel(k, UNITS)) : s.h0;
      });
    const ctx = gsap.context(() => {
      if (motion.reduce()) {
        fill(1);
        pp.forEach((x) => {
          gsap.set(x.querySelector(`.${s.ppFill}`), { scaleX: Number(x.dataset.s) });
          const n = x.querySelector<HTMLElement>(`.${s.num}`);
          if (n) n.textContent = `${x.dataset.v}${x.dataset.suf}`;
        });
        return;
      }
      fill(0);
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: () => (root.offsetHeight > window.innerHeight ? "bottom bottom" : "top top"),
          end: "+=130%",
          pin: true,
          scrub: 0.5,
          onUpdate: (self) => fill(Math.min(1, Math.max(0, (self.progress - 0.15) / 0.5))),
        },
      });
      tl.from(q("h2"), { yPercent: 30, autoAlpha: 0, duration: 0.12 }, 0).from(
        q(`.${s.dash}`),
        { rotateX: 16, y: 60, autoAlpha: 0, transformPerspective: 1400, duration: 0.18, ease: "power3.out" },
        0.04,
      );
      pp.forEach((x, i) => {
        const n = x.querySelector<HTMLElement>(`.${s.num}`);
        const v = Number(x.dataset.v);
        const o = { v: 0 };
        tl.to(x.querySelector(`.${s.ppFill}`), { scaleX: Number(x.dataset.s), duration: 0.25, ease: "power2.out" }, 0.45 + i * 0.1).to(
          o,
          { v, duration: 0.25, ease: "power2.out", onUpdate: () => n && (n.textContent = `${Math.round(o.v)}${x.dataset.suf}`) },
          0.45 + i * 0.1,
        );
      });
      tl.to({}, { duration: 0.01 }, 0.99);
    }, root);
    return () => ctx.revert();
  }, [motion]);

  return (
    <section id="teachers" className={s.teachSec} aria-labelledby="teachH">
      <div ref={ref} className={s.teach}>
        <div className={s.top2}>
          <h2 id="teachH">
            給老師：
            <br />
            全班的進度，一眼看完。
          </h2>
          <p>給全班一個代碼就能加入。誰卡在哪一個單元、前測和後測差多少，都在同一頁。學生只用暱稱，不用本名。</p>
        </div>
        <div className={s.dash} role="img" aria-label="老師畫面示意：8 位學生 12 個單元的完成度，前測平均 52 分、後測平均 78 分，32 人中 21 人完成人生第一年。數字是假資料。">
          <div className={s.hd} aria-hidden="true">
            <b>高二 3 班 · 32 人</b>
            <span>本週 · 全部單元</span>
          </div>
          <div className={s.panel} aria-hidden="true">
            <h4>單元完成度</h4>
            <div className={s.heat}>
              {CLASS_NICKS.map((nick) => (
                <div key={nick} className={s.heatRow}>
                  <span>{nick}</span>
                  {Array.from({ length: UNITS }, (_, u) => (
                    <i key={u} />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className={`${s.panel} ${s.prepost}`} aria-hidden="true">
            <h4>前測 → 後測（全班平均）</h4>
            {PRE_POST.map((x) => (
              <div key={x.label} className={s.pp} data-s={x.value / x.max} data-v={x.value} data-suf={x.suffix}>
                <span>{x.label}</span>
                <div className={s.ppTr}>
                  <i className={`${s.ppFill} ${s[`tone_${x.tone}`]}`} />
                </div>
                <b className={s.num}>0</b>
              </div>
            ))}
          </div>
        </div>
        <p className={s.fine}>畫面示意，數字是假資料。</p>
      </div>
    </section>
  );
}
