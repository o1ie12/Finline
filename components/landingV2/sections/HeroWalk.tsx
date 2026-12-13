"use client";

import { useRef } from "react";
import gsap from "gsap";
import { AGES, MOMENTS, lineName } from "../data";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import { logLandingEvent } from "@/lib/landingEvents";
import { DEFAULT_PALETTE, type AtlasPalette } from "./heroWalk/atlas";
import type { Floor } from "./heroWalk/scene";
import s from "../landingV2.module.css";

/** Reads the landing tokens the canvas needs (the theme pass only changes tokens). */
function readPalette(root: HTMLElement): AtlasPalette {
  const cs = getComputedStyle(root);
  const v = (name: string, key: keyof AtlasPalette) => cs.getPropertyValue(name).trim() || DEFAULT_PALETTE[key];
  return {
    ink: v("--lv-ink", "ink"),
    paper: v("--lv-paper", "paper"),
    amber: v("--lv-amber", "amber"),
    mute: v("--lv-mute", "mute"),
    stamp: v("--lv-stamp", "stamp"),
    page: v("--lv-page", "page"),
    text: v("--lv-tc", "text"),
    num: v("--lv-num", "num"),
  };
}

/** 1. The walk from 16 to 22 (spec 6.1). */
export function HeroWalk() {
  const motion = useMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useIsoLayoutEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const reduce = motion.reduce();
    const small = motion.small();
    const q = gsap.utils.selector(stage);
    let floor: Floor | null = null;
    let progress = 0;
    let alive = true;
    const logged = new Set<number>();
    const ageBars = q(`.${s.agebar} b`) as HTMLElement[];
    const capT = q(`.${s.mcapT}`)[0] as HTMLElement;
    const capS = q(`.${s.mcapS}`)[0] as HTMLElement;
    const cap = q(`.${s.mcap}`)[0] as HTMLElement;

    const setMoment = (i: number) => {
      if (i < 0) {
        gsap.to(cap, { autoAlpha: 0, duration: 0.3 });
        return;
      }
      const m = MOMENTS[i];
      gsap.to(q(`.${s.tkCol}`), { yPercent: -(m.age - 16) * (100 / AGES.length), duration: 0.7, ease: "expo.out" });
      ageBars.forEach((b) => b.classList.toggle(s.on, Number(b.dataset.age) === m.age));
      gsap.to(cap, {
        autoAlpha: 0,
        y: -10,
        duration: 0.18,
        overwrite: true,
        onComplete: () => {
          capT.textContent = m.caption;
          capS.textContent = `錢途「${lineName(m.line)}」會遇到`;
          gsap.fromTo(cap, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out" });
        },
      });
    };

    const ctx = gsap.context(() => {
      if (reduce) return;
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: "top top",
          end: () => `+=${small ? 900 : 1040}%`,
          pin: true,
          scrub: 0.5,
          onUpdate: (self) => {
            progress = self.progress;
            floor?.setProgress(Math.min(1, self.progress / 0.97));
            for (const pct of [25, 50, 75, 100]) {
              if (self.progress * 100 >= pct - 0.5 && !logged.has(pct)) {
                logged.add(pct);
                logLandingEvent("hero_walk_progress", { pct: String(pct) });
              }
            }
          },
          // Render only while the hero is pinned or still ahead.
          onToggle: (self) => floor?.run(self.isActive || self.progress < 1),
        },
      });
      tl.to(q(`.${s.cue}`), { autoAlpha: 0, duration: 0.01 }, 0.008)
        .to(q(`.${s.hhead}`), { autoAlpha: 0, y: -40, duration: 0.016, ease: "power2.in" }, 0.014)
        .fromTo(q(`.${s.ticker}, .${s.agebar}`), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.012 }, 0.032)
        .to(q(`.${s.ticker}, .${s.agebar}, .${s.mcap}`), { autoAlpha: 0, duration: 0.012 }, 0.975)
        .to(canvas, { autoAlpha: 0, duration: 0.015 }, 0.98)
        .to({}, { duration: 0.001 }, 0.999);
      // On load, not on scroll: the headline rises out of its mask.
      gsap.from(q(`.${s.hhead} h1 em`), { yPercent: 110, stagger: 0.1, duration: 1.2, ease: "expo.out", delay: 0.15 });
      gsap.from(q(`.${s.hhead} p, .${s.cta}`), { autoAlpha: 0, y: 16, duration: 0.8, delay: 0.6, stagger: 0.08 });
    }, stage);

    // three.js loads after first paint and after the fonts the atlas draws with.
    const palette = readPalette(stage);
    const fonts = Promise.race([
      Promise.all([document.fonts.load(`900 40px ${palette.text}`), document.fonts.load(`800 40px ${palette.num}`)]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    const onPointer = (e: PointerEvent) => floor?.pointer(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
    void Promise.all([import("./heroWalk/scene"), fonts]).then(([mod]) => {
      if (!alive) return;
      try {
        floor = mod.createFloor(canvas, {
          moments: MOMENTS,
          small,
          reduce,
          palette,
          onActive: (i) => (progress > 0.03 && progress < 0.975 ? setMoment(i) : setMoment(-1)),
        });
      } catch {
        // No WebGL: the page reads the same without the floor.
        canvas.style.display = "none";
        return;
      }
      floor.setProgress(Math.min(1, progress / 0.97));
      window.addEventListener("pointermove", onPointer);
      motion.refresh();
    });

    return () => {
      alive = false;
      window.removeEventListener("pointermove", onPointer);
      floor?.dispose();
      ctx.revert();
    };
  }, [motion]);

  return (
    <section id="hero" className={s.hero} aria-labelledby="lvH1">
      <div ref={stageRef} className={s.stage}>
        <canvas ref={canvasRef} className={s.gl} aria-hidden="true" />
        <div className={s.hhead}>
          <h1 id="lvH1">
            <span>
              <em>第一次自己管錢，</em>
            </span>
            <span>
              <em>先在這裡搞砸。</em>
            </span>
          </h1>
          <p>錢途是給高中生的金錢模擬。從 16 歲走到 22 歲，打工、帳單、詐騙訊息全都會來。玩錯了，不會真的少錢。學生永遠免費。</p>
          <div className={s.cta}>
            <a className={`${s.btn} ${s.amb}`} href="#playtests" onClick={(e) => (e.preventDefault(), motion.goTo("playtests"))}>
              直接試玩 <i aria-hidden="true">→</i>
            </a>
            <a className={`${s.btn} ${s.ghost}`} href="#card" onClick={(e) => (e.preventDefault(), motion.goTo("card"))}>
              登入
            </a>
          </div>
        </div>
        <div className={`${s.ticker} ${s.num}`} aria-hidden="true">
          <span className={s.tkAge}>
            <span className={s.tkCol}>
              {AGES.map((a) => (
                <i key={a}>{a}</i>
              ))}
            </span>
          </span>
          <span className={s.tkUnit}>歲</span>
        </div>
        <div className={s.mcap} aria-live="polite">
          <b className={s.mcapT} />
          <small className={s.mcapS} />
        </div>
        <div className={s.agebar} aria-hidden="true">
          {AGES.map((a) => (
            <b key={a} data-age={a}>
              {a}
            </b>
          ))}
        </div>
        <div className={s.cue} aria-hidden="true">
          <span>往下滑，從 16 歲開始走</span>
          <i />
        </div>
      </div>
    </section>
  );
}
