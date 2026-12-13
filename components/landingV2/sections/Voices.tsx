"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PLACEHOLDER_VOICES } from "../data";
import { voicePlace } from "../motion/plateau";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import s from "../landingV2.module.css";

/**
 * 8. Voices (spec 6.8): one card at a time comes from deep behind, holds in
 * the middle, then passes the camera. The quotes are PLACEHOLDERS: LandingV2
 * renders this only when SHOW_PLACEHOLDER_VOICES is on, never in production.
 */
export function Voices() {
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);
  const n = PLACEHOLDER_VOICES.length;

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root || motion.reduce()) return;
    const cards = Array.from(root.querySelectorAll<HTMLElement>(`.${s.vq}`));
    const place = (p: number) =>
      cards.forEach((el, i) => {
        const v = voicePlace(p, i, n);
        el.style.transform = `translate(-50%,-50%) translate3d(${v.x}vw,${v.y}vh,${v.z}px) rotate(${v.rot}deg)`;
        el.style.opacity = String(v.opacity);
        el.style.zIndex = String(Math.round(1000 + v.z));
        el.style.visibility = v.opacity < 0.01 ? "hidden" : "visible";
      });
    place(0);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({ trigger: root, start: "top top", end: `+=${n * 70}%`, pin: true, scrub: 0.4, onUpdate: (self) => place(self.progress) });
    }, root);
    return () => ctx.revert();
  }, [motion, n]);

  return (
    <section id="voices" className={s.voicesSec} aria-labelledby="voicesH">
      <div ref={ref} className={s.vs} data-reduce-grid>
        <h2 id="voicesH">玩過的人說</h2>
        <div className={s.vworld}>
          {PLACEHOLDER_VOICES.map((v) => (
            <figure key={v.quote} className={`${s.vq} ${s[`vq_${v.tone}`]}`}>
              <blockquote>
                <p>{v.quote}</p>
              </blockquote>
              <figcaption className={s.who}>
                <span>{v.who}</span>
                <span className={s.ph}>[placeholder]</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
