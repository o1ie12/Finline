"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import s from "../landingV2.module.css";

/*
 * Wording rule (spec 6.9): the Northwestern row presents an advisor and his
 * affiliation, not a partnership with the university. Keep the heading
 * 一起做這件事的 (never 合作夥伴 or 官方合作). Text wordmarks only: no logos
 * until there is written permission (Northwestern's name and marks are
 * controlled by the university). Before the flag goes on in production, Ryan
 * confirms this wording in writing with Dr. Libbey and with FINLEA.
 */
const ROWS = [
  { mark: "FINLEA", name: "財金智慧教育推廣協會", text: "專做金融教育的協會。錢途的方向和遊戲，參考了他們的課堂。" },
  { mark: "Northwestern", name: "顧問 Dr. Nathan Libbey", text: "Northwestern University。幫錢途看產品和推廣的方向。" },
];

/** 9. Partners: the wordmarks rise letter by letter out of a mask. */
export function Partners() {
  const motion = useMotion();
  const ref = useRef<HTMLElement>(null);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root || motion.reduce()) return;
    const ctx = gsap.context(() => {
      root.querySelectorAll<HTMLElement>(`.${s.pr}`).forEach((r) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: r, start: "top 80%", end: "top 40%", scrub: 0.6 } });
        tl.fromTo(r.querySelectorAll(`.${s.nm} em`), { yPercent: 115, rotate: 8 }, { yPercent: 0, rotate: 0, stagger: 0.04, duration: 0.5, ease: "power3.out" })
          .fromTo(r.querySelector("p"), { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.4 }, 0.25)
          .fromTo(r.querySelector(`.${s.prRule}`), { scaleX: 0 }, { scaleX: 1, duration: 0.3 }, 0);
      });
    }, root);
    return () => ctx.revert();
  }, [motion]);

  return (
    <section id="partners" ref={ref} className={s.partners} aria-labelledby="partnersH">
      <p className={s.eyebrow} id="partnersH">
        一起做這件事的
      </p>
      {ROWS.map((r) => (
        <div key={r.mark} className={s.pr}>
          <i className={s.prRule} aria-hidden="true" />
          <div className={s.nm} aria-label={r.mark} role="img">
            <span aria-hidden="true">
              {[...r.mark].map((ch, i) => (
                <em key={i}>{ch}</em>
              ))}
            </span>
          </div>
          <p>
            <b>{r.name}</b>
            {r.text}
          </p>
        </div>
      ))}
    </section>
  );
}
