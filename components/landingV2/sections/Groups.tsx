"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { lineVars } from "@/lib/design/lineVars";
import { getLine } from "@/lib/lines";
import { GROUP_CODE, RACE_SCALE, TEAMS } from "../data";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import s from "../landingV2.module.css";

const FLAP_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 6. Groups (spec 6.6): a join code that flips in, and a race of chapters, never money. */
export function Groups() {
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const q = gsap.utils.selector(root);
    const rows = q(`.${s.rrow}`) as HTMLElement[];
    const tiles = q(`.${s.flap} b`) as HTMLElement[];
    const timers: ReturnType<typeof setInterval>[] = [];
    const settle = () => tiles.forEach((b, i) => (b.textContent = GROUP_CODE[i]));
    const ctx = gsap.context(() => {
      if (motion.reduce()) {
        settle();
        rows.forEach((r) => {
          const n = r.querySelector<HTMLElement>(`.${s.num}`);
          gsap.set(r.querySelector(`.${s.trFill}`), { scaleX: 1 });
          gsap.set(r.querySelector(`.${s.knob}`), { left: r.dataset.w });
          if (n) n.textContent = n.dataset.v ?? "";
        });
        return;
      }
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: () => (root.offsetHeight > window.innerHeight ? "bottom bottom" : "top top"),
          end: "+=110%",
          pin: true,
          scrub: 0.5,
        },
      });
      tl.from(q("h2"), { yPercent: 30, autoAlpha: 0, duration: 0.15 }, 0).from(q(`.${s.join}`), { x: 60, autoAlpha: 0, duration: 0.15 }, 0.05);
      rows.forEach((r, i) => {
        const n = r.querySelector<HTMLElement>(`.${s.num}`);
        const v = Number(n?.dataset.v ?? 0);
        const o = { v: 0 };
        const at = 0.2 + i * 0.04;
        tl.to(r.querySelector(`.${s.trFill}`), { scaleX: 1, ease: "power1.inOut", duration: 0.6 }, at)
          .to(r.querySelector(`.${s.knob}`), { left: r.dataset.w, ease: "power1.inOut", duration: 0.6 }, at)
          .to(o, { v, ease: "power1.inOut", duration: 0.6, onUpdate: () => n && (n.textContent = String(Math.round(o.v))) }, at);
      });
      tl.to({}, { duration: 0.01 }, 0.99);
      // The join code scrambles through letters and settles, once.
      ScrollTrigger.create({
        trigger: root,
        start: "top 40%",
        once: true,
        onEnter: () =>
          tiles.forEach((b, i) => {
            let k = 0;
            const n = 10 + i * 5;
            const id = setInterval(() => {
              b.textContent = k >= n ? GROUP_CODE[i] : FLAP_CHARS[(k * 7 + i * 11) % FLAP_CHARS.length];
              gsap.fromTo(b, { rotateX: -70 }, { rotateX: 0, duration: 0.08 });
              if (k++ >= n) clearInterval(id);
            }, 55);
            timers.push(id);
          }),
      });
    }, root);
    return () => {
      timers.forEach(clearInterval);
      ctx.revert();
    };
  }, [motion]);

  return (
    <section id="groups" className={s.groupsSec} aria-labelledby="groupsH">
      <div ref={ref} className={s.groups}>
        <div className={s.top2}>
          <h2 id="groupsH">
            跟同學組隊。
            <br />
            比誰學完，不比誰有錢。
          </h2>
          <div className={s.join}>
            <span>小組代碼</span>
            <div className={s.flap} aria-label={`小組代碼 ${GROUP_CODE}（示意）`} role="img">
              {[...GROUP_CODE].map((_, i) => (
                <b key={i} aria-hidden="true">
                  -
                </b>
              ))}
            </div>
          </div>
        </div>
        <div className={s.race}>
          {TEAMS.map((t) => {
            const w = `${(t.chapters / RACE_SCALE) * 100}%`;
            const line = getLine(t.line);
            return (
              <div key={t.name} className={`${s.rrow} ${t.me ? s.me : ""}`} data-w={w}>
                <div className={s.who}>
                  <i aria-hidden="true" style={line ? lineVars(line) : undefined}>
                    {t.members.map((m) => (
                      <em key={m}>{m}</em>
                    ))}
                  </i>
                  <span>{t.name}</span>
                </div>
                <div className={s.tr} aria-hidden="true">
                  <i className={s.trFill} style={{ width: w }} />
                  <i className={s.knob} />
                </div>
                <b className={s.num} data-v={t.chapters} aria-label={`${t.chapters} 章`}>
                  0
                </b>
              </div>
            );
          })}
        </div>
        <p className={s.fine}>看板只算完成的章節、人生里程碑和徽章，從來不排誰的錢比較多。小組和數字是示意。</p>
      </div>
    </section>
  );
}
