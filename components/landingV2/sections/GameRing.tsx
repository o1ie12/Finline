"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { lineVars } from "@/lib/design/lineVars";
import { RING } from "../data";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import { Nudge } from "../motion/Nudge";
import { logLandingEvent } from "@/lib/landingEvents";
import s from "../landingV2.module.css";

const FULL_SPIN = 330;

/** 5. The ring of 12 games (spec 6.5): spin it once to go on. */
export function GameRing() {
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const [touch, setTouch] = useState(false);
  const [finished, setFinished] = useState(false);
  const [lockedUi, setLockedUi] = useState(false);
  const turnBy = useRef<(deg: number) => void>(() => undefined);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    const hand = handRef.current;
    if (!root || !hand) return;
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    const q = gsap.utils.selector(root);
    const ring = q(`.${s.ring}`)[0] as HTMLElement;
    const stage = q(`.${s.ringStage}`)[0] as HTMLElement;
    const fill = q(`.${s.spinFill}`)[0] as HTMLElement;
    const cards = q(`.${s.gcard}`) as HTMLElement[];
    const reduce = motion.reduce();
    let R = 0;
    const layout = () => {
      const wd = ring.offsetWidth;
      R = Math.round(wd / 2 / Math.tan(Math.PI / 12)) + 40;
      cards.forEach((c, i) => (c.style.transform = `rotateY(${i * 30}deg) translateZ(${R}px)`));
    };
    layout();
    window.addEventListener("resize", layout);
    const st = { rot: 0, vel: 0, drag: false, x: 0, spun: 0, done: false, front: -1 };
    let ringT: ReturnType<typeof setInterval> | null = null;
    let firstT: ReturnType<typeof setTimeout> | null = null;

    const apply = () => {
      gsap.set(ring, { rotateX: -6, rotateY: st.rot, z: -R });
      const f = (((Math.round(-st.rot / 30) % 12) + 12) % 12) as number;
      if (f !== st.front) {
        st.front = f;
        cards.forEach((c, i) => c.classList.toggle(s.dim, i !== f));
      }
    };
    const stopHints = () => {
      if (ringT) clearInterval(ringT);
      if (firstT) clearTimeout(firstT);
      gsap.killTweensOf(hand);
      gsap.set(hand, { autoAlpha: 0 });
    };
    const finish = (via: "spun" | "skip") => {
      if (st.done) return;
      st.done = true;
      stopHints();
      setFinished(true);
      setLockedUi(false);
      logLandingEvent(via === "spun" ? "ring_spun" : "ring_skip");
      if (motion.lock.isLocked("ring")) {
        if (via === "spun") setTimeout(() => motion.lock.isLocked("ring") && motion.lock.unlock(), 500);
        else motion.lock.unlock();
      }
    };
    const addSpin = (d: number) => {
      st.spun += Math.abs(d);
      gsap.set(fill, { scaleX: Math.min(1, st.spun / FULL_SPIN) });
      if (!st.done && st.spun >= FULL_SPIN) finish("spun");
    };
    turnBy.current = (deg) => {
      st.vel = 0;
      gsap.to(st, { rot: st.rot + deg, duration: 0.5, ease: "power3.out", onUpdate: () => undefined });
      addSpin(Math.abs(deg));
    };

    const down = (e: PointerEvent) => {
      st.drag = true;
      st.x = e.clientX;
      st.vel = 0;
      stage.setPointerCapture(e.pointerId);
      gsap.killTweensOf(hand);
      gsap.set(hand, { autoAlpha: 0 });
    };
    const move = (e: PointerEvent) => {
      if (!st.drag) return;
      const dx = e.clientX - st.x;
      st.x = e.clientX;
      st.rot += dx * 0.3;
      st.vel = dx * 0.3;
      addSpin(dx * 0.3);
    };
    const up = () => (st.drag = false);
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);

    const tick = () => {
      if (!st.drag) {
        st.rot += st.vel;
        if (Math.abs(st.vel) > 0.05) addSpin(st.vel);
        st.vel *= 0.94;
        if (!reduce && Math.abs(st.vel) < 0.02) st.rot -= 0.04;
      }
      apply();
    };
    // Spin only while the ring is on screen.
    let ticking = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !ticking) {
        gsap.ticker.add(tick);
        ticking = true;
      } else if (!e.isIntersecting && ticking) {
        gsap.ticker.remove(tick);
        ticking = false;
      }
    });
    io.observe(root);
    apply();

    // The nudge: press right of center, drag 200px left while the ring turns 50°.
    const rhint = () => {
      if (st.done || st.drag) return;
      const from = st.rot;
      gsap
        .timeline()
        .set(hand, { x: 90, autoAlpha: 0, scale: 1 })
        .to(hand, { autoAlpha: 1, duration: 0.25 })
        .to(hand, { scale: 0.85, duration: 0.12 })
        .to(hand, { x: -110, duration: 0.8, ease: "power2.inOut" })
        .to(st, { rot: from - 50, duration: 0.8, ease: "power2.inOut" }, "<")
        .to(hand, { autoAlpha: 0, scale: 1, duration: 0.25 });
    };
    const enterRing = () => {
      if (st.done || reduce || !motion.lenis()) return;
      motion.lock.lock(
        (d) => {
          if (d < 0) {
            stopHints();
            setLockedUi(false);
            motion.lock.unlockUp();
          }
        },
        {
          owner: "ring",
          root,
          raw: (dy) => {
            st.vel += Math.sign(dy) * Math.min(6, Math.abs(dy) / 18);
          },
          skip: () => finish("skip"),
        },
      );
      setLockedUi(true);
      firstT = setTimeout(rhint, 700);
      ringT = setInterval(rhint, 4200);
    };

    const ctx = gsap.context(() => {
      if (reduce) return;
      ScrollTrigger.create({ trigger: root, start: "top top", end: "+=1", pin: true, onEnter: () => !motion.isAuto() && enterRing() });
    }, root);
    const off = motion.onArrive("games", enterRing);
    const skipBtn = q(`.${s.rskip}`)[0];
    const onSkip = () => finish("skip");
    skipBtn?.addEventListener("click", onSkip);

    return () => {
      off();
      skipBtn?.removeEventListener("click", onSkip);
      stopHints();
      io.disconnect();
      if (ticking) gsap.ticker.remove(tick);
      window.removeEventListener("resize", layout);
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      if (motion.lock.isLocked("ring")) motion.lock.unlock();
      ctx.revert();
    };
  }, [motion]);

  return (
    <section id="games" className={s.gamesSec} aria-labelledby="gamesH">
     <div ref={ref} className={`${s.games} ${lockedUi ? s.locked : ""}`}>
      <div className={s.gHead}>
        <h2 id="gamesH">
          12 個遊戲。
          <br />
          在人生裡遇到，就會開。
        </h2>
        <p>每個遊戲對應一門課。玩過的都會放在練習架上，可以一直重玩，結果不會改變你的人生。</p>
      </div>
      <div
        className={s.ringStage}
        data-cur
        data-play
        tabIndex={0}
        role="group"
        aria-roledescription="轉盤"
        aria-label="12 個遊戲，用左右方向鍵轉動"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") (e.preventDefault(), turnBy.current(30));
          if (e.key === "ArrowRight") (e.preventDefault(), turnBy.current(-30));
        }}
      >
        <div className={s.ring}>
          {RING.map(({ line, blurb }, i) => (
            <div key={line.slug} className={s.gcard} style={lineVars(line)}>
              <span className={s.no}>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3>{line.name}</h3>
                <p>{blurb}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={s.spinbar}>
        <div className={s.spinpill}>
          <span>{finished ? "12 個都看過了。往下滑。" : touch ? "左右拖曳，把它轉一圈" : "拖曳或滑動滾輪，把它轉一圈"}</span>
          <i aria-hidden="true">
            <b className={s.spinFill} />
          </i>
        </div>
        <button className={s.rskip} type="button">
          跳過
        </button>
      </div>
      <Nudge ref={handRef} tone="light" />
     </div>
    </section>
  );
}
