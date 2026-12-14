"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import { Nudge, repeatNudge } from "../motion/Nudge";
import { logLandingEvent } from "@/lib/landingEvents";
import { ScamSwipe } from "./playtests/ScamSwipe";
import { CupMath } from "./playtests/CupMath";
import { ZeroDollarPhone } from "./playtests/ZeroDollarPhone";
import { LeaseClause } from "./playtests/LeaseClause";
import { FirstMonth } from "./playtests/FirstMonth";
import s from "../landingV2.module.css";

const TABS = ["詐騙", "手搖", "分期", "租約", "第一個月"];
const N = TABS.length;
type Exit = "done" | "skip" | "esc" | "up";

/**
 * 4. Five playtests in one frame (spec 6.4). Entering locks the page; each
 * chapter nudges until it is played; down goes to the next chapter only after
 * playing, up goes back; the last chapter, 跳過試玩 or Esc unlock and go to
 * the ring.
 */
export function Playtests() {
  const motion = useMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const [c, setC] = useState(0);
  const [played, setPlayed] = useState<boolean[]>(() => Array(N).fill(false));
  const [locked, setLocked] = useState(false);
  const [exited, setExited] = useState(false);
  const st = useRef({ c: 0, played: Array(N).fill(false) as boolean[], done: false, prev: 0, dir: 1 });
  const hints = useRef<(() => gsap.core.Timeline | void)[]>([]);
  const stopNudge = useRef<() => void>(() => undefined);

  const playHint = useCallback((n: number) => {
    if (motion.reduce()) return;
    const h = handRef.current;
    if (h) gsap.killTweensOf(h);
    hints.current[n]?.();
  }, [motion]);

  const schedule = useCallback(() => {
    stopNudge.current();
    const n = st.current.c;
    if (st.current.played[n] || st.current.done || !motion.lock.isLocked("playtests")) return;
    stopNudge.current = repeatNudge(
      () => playHint(n),
      () => motion.lock.isLocked("playtests") && !st.current.played[n] && st.current.c === n,
      1100,
      5200,
    );
  }, [motion, playHint]);

  const toast = useCallback((msg: string) => {
    const t = toastRef.current;
    if (!t) return;
    t.textContent = msg;
    gsap.killTweensOf(t);
    gsap.fromTo(t, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3 });
    gsap.to(t, { autoAlpha: 0, delay: 2.6, duration: 0.4 });
  }, []);

  const go = useCallback((n: number) => {
    if (n === st.current.c || n < 0 || n >= N) return;
    st.current.dir = n > st.current.c ? 1 : -1;
    st.current.prev = st.current.c;
    st.current.c = n;
    if (handRef.current) gsap.set(handRef.current, { autoAlpha: 0 });
    setC(n);
  }, []);

  const leave = useCallback(
    (via: Exit) => {
      if (st.current.done) return;
      st.current.done = true;
      stopNudge.current();
      setLocked(false);
      setExited(true);
      logLandingEvent("playtest_exit", { via, lastChapter: st.current.c + 1 });
      if (motion.lock.isLocked("playtests")) motion.lock.unlock();
      motion.goTo("games");
    },
    [motion],
  );

  const push = useCallback(
    (d: 1 | -1) => {
      const n = st.current.c;
      if (d > 0) {
        if (!st.current.played[n]) {
          playHint(n);
          toast("先玩一下再往下。不想玩，按右上角「跳過試玩」。");
          if (frameRef.current) gsap.fromTo(frameRef.current, { x: -8 }, { x: 0, duration: 0.6, ease: "elastic.out(1,0.3)" });
          return;
        }
        if (n < N - 1) go(n + 1);
        else leave("done");
      } else if (n > 0) go(n - 1);
      else {
        stopNudge.current();
        setLocked(false);
        logLandingEvent("playtest_exit", { via: "up", lastChapter: 1 });
        motion.lock.unlockUp();
      }
    },
    [go, leave, motion, playHint, toast],
  );

  const enter = useCallback(
    (via: "scroll" | "button") => {
      if (st.current.done || motion.reduce() || !motion.lenis()) return;
      logLandingEvent("playtest_enter", { via });
      motion.lock.lock(push, { owner: "playtests", root: sectionRef.current, skip: () => leave("esc") });
      setLocked(true);
      schedule();
    },
    [leave, motion, push, schedule],
  );

  // The pin, and the arrival from the hero's 直接試玩.
  useIsoLayoutEffect(() => {
    const pin = pinRef.current;
    if (!pin) return;
    const ctx = gsap.context(() => {
      if (motion.reduce()) return;
      ScrollTrigger.create({
        trigger: pin,
        start: "top top",
        end: "+=1",
        pin: true,
        onEnter: () => {
          if (motion.isAuto()) return;
          const top = (sectionRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY + 2;
          motion.lenis()?.scrollTo(top, { immediate: true, force: true });
          enter("scroll");
        },
      });
    }, pin);
    const off = motion.onArrive("playtests", () => enter("button"));
    return () => {
      off();
      stopNudge.current();
      if (motion.lock.isLocked("playtests")) motion.lock.unlock();
      ctx.revert();
    };
  }, [motion, enter]);

  // Chapter change: the old one slides up and out, the new one comes from below.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const chs = Array.from(frame.querySelectorAll<HTMLElement>(`.${s.ch}`));
    const { prev, dir } = st.current;
    const a = chs[prev];
    const b = chs[c];
    if (!b || a === b) return;
    if (motion.reduce()) {
      gsap.set(chs, { clearProps: "all" });
      return;
    }
    gsap.to(a, { yPercent: -14 * dir, autoAlpha: 0, duration: 0.4, ease: "power3.in" });
    gsap.fromTo(b, { yPercent: 14 * dir, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.6, delay: 0.2, ease: "power3.out" });
    st.current.prev = c;
    schedule();
  }, [c, motion, schedule]);

  const onPlayed = useCallback(
    (n: number) => () => {
      if (st.current.played[n]) return;
      st.current.played = st.current.played.map((p, i) => p || i === n);
      setPlayed(st.current.played);
      logLandingEvent("playtest_played", { n: n + 1 });
      stopNudge.current();
      if (toastRef.current) {
        gsap.killTweensOf(toastRef.current);
        gsap.set(toastRef.current, { autoAlpha: 0 });
      }
    },
    [],
  );
  const [handlers] = useState(() => Array.from({ length: N }, (_, n) => onPlayed(n)));
  const [registers] = useState(() => Array.from({ length: N }, (_, n) => (fn: () => gsap.core.Timeline | void) => void (hints.current[n] = fn)));
  const finish = useCallback(() => {
    if (motion.lock.isLocked("playtests")) leave("done");
    else {
      st.current.done = true;
      setExited(true);
      motion.goTo("games");
    }
  }, [leave, motion]);


  return (
    <section id="playtests" ref={sectionRef} className={s.demoSec} aria-labelledby="demoH">
      <div ref={pinRef} className={s.dm}>
        <div ref={frameRef} className={`${s.frame} ${locked ? s.locked : ""}`}>
          <i className={s.corner} />
          <i className={s.corner} />
          <i className={s.corner} />
          <i className={s.corner} />
          <div className={s.tabs}>
            <div className={s.t} role="tablist" aria-label="試玩">
              {TABS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  id={`lvTab${i}`}
                  aria-selected={c === i}
                  aria-controls={`lvCh${i}`}
                  className={`${c === i ? s.on : ""} ${played[i] ? s.done : ""}`}
                  onClick={() => go(i)}
                >
                  {String(i + 1).padStart(2, "0")} <b>{label}</b>
                </button>
              ))}
            </div>
            <div className={s.lockinfo}>
              <span className={s.pill}>
                <b aria-hidden="true" />
                試玩中，畫面先停在這
              </span>
              <button type="button" onClick={() => leave("skip")}>
                跳過試玩
              </button>
            </div>
          </div>
          {[ScamSwipe, CupMath, ZeroDollarPhone, LeaseClause].map((Chapter, i) => (
            <div key={i} id={`lvCh${i}`} role="tabpanel" aria-labelledby={`lvTab${i}`} className={`${s.ch} ${c === i ? s.on : ""}`} inert={c !== i}>
              <Chapter active={c === i} onPlayed={handlers[i]} registerHint={registers[i]} hand={handRef} frame={frameRef} reduce={motion.reduce} />
            </div>
          ))}
          <div id="lvCh4" role="tabpanel" aria-labelledby="lvTab4" className={`${s.ch} ${c === 4 ? s.on : ""}`} inert={c !== 4}>
            <FirstMonth active={c === 4} onPlayed={handlers[4]} registerHint={registers[4]} hand={handRef} frame={frameRef} reduce={motion.reduce} onFinish={finish} />
          </div>
          <Nudge ref={handRef} />
          <div ref={toastRef} className={s.toast} role="status" />
          <div className={s.nextc} data-show={played[c] && !exited && c < N - 1 ? "" : undefined}>
            <button className={s.btn} type="button" onClick={() => (c < N - 1 ? go(c + 1) : leave("done"))}>
              下一個 <i aria-hidden="true">↓</i>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
