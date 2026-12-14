"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import type { ScrollTrigger as ST } from "gsap/ScrollTrigger";
import { SOURCES } from "@/content/sources";
import { OFFER_STEPS, YOUTH_FRAUD_SUSPECTS } from "../data";
import { fmt, offerStep } from "../motion/plateau";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import { Nudge, relTo } from "../motion/Nudge";
import { logLandingEvent } from "@/lib/landingEvents";
import s from "../landingV2.module.css";

type Answer = { took: boolean; step: number } | null;

/** 3. The climbing offer: a stranger's pay goes up until you answer (spec 6.3). */
export function ClimbingOffer() {
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const [answer, setAnswer] = useState<Answer>(null);
  const [skipped, setSkipped] = useState(false);
  const stepRef = useRef(0);
  const api = useRef<{ answer(took: boolean): void; skip(): void } | null>(null);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    const hand = handRef.current;
    if (!root || !hand) return;
    const q = gsap.utils.selector(root);
    const bid = q(`.${s.bid}`)[0] as HTMLElement;
    const bidT = q(`.${s.bidT}`)[0] as HTMLElement;
    const bidN = q(`.${s.bidN}`)[0] as HTMLElement;
    const bidSub = q(`.${s.bidSub}`)[0] as HTMLElement;
    const pushes = q(`.${s.push} span`) as HTMLElement[];
    const num = { v: OFFER_STEPS[0].n };
    let cur = -1;
    let answered = false;
    let lockedOnce = false;
    let st: ST | null = null;
    let hintTimer: ReturnType<typeof setInterval> | null = null;
    let firstHint: ReturnType<typeof setTimeout> | null = null;
    const reduce = motion.reduce();

    const toast = (msg: string) => {
      const t = q(`.${s.otoast}`)[0] as HTMLElement;
      t.textContent = msg;
      gsap.killTweensOf(t);
      gsap.fromTo(t, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3 });
      gsap.to(t, { autoAlpha: 0, delay: 2.4, duration: 0.4 });
    };
    const shake = () => {
      gsap.fromTo(q(`.${s.ans} .${s.btn}`), { y: 0 }, { y: -12, duration: 0.18, yoyo: true, repeat: 3, stagger: 0.08, ease: "power2.out" });
      gsap.fromTo(bid, { x: -10 }, { x: 0, duration: 0.6, ease: "elastic.out(1,0.3)" });
    };
    const tapHint = () => {
      const no = q(`[data-a="no"]`)[0];
      if (!no || answered) return;
      const r = relTo(no, root);
      const x = r.x + r.w / 2;
      const y = r.y + r.h / 2;
      gsap
        .timeline()
        .set(hand, { x: x + 60, y: y - 70, autoAlpha: 0, scale: 1 })
        .to(hand, { autoAlpha: 1, x, y, duration: 0.6, ease: "power2.out" })
        .to(hand, { scale: 0.8, duration: 0.12, yoyo: true, repeat: 1 })
        .to(no, { scale: 0.94, duration: 0.12, yoyo: true, repeat: 1 }, "<")
        .to(hand, { autoAlpha: 0, duration: 0.3, delay: 0.3 });
    };
    const endLock = () => {
      if (hintTimer) clearInterval(hintTimer);
      if (firstHint) clearTimeout(firstHint);
      root.classList.remove(s.locked);
      gsap.to(q(`.${s.oprompt}`), { autoAlpha: 0, duration: 0.2 });
      gsap.set(hand, { autoAlpha: 0 });
    };

    const show = (i: number) => {
      if (i === cur || answered) return;
      const step = OFFER_STEPS[i];
      bidT.textContent = step.t;
      bidSub.textContent = step.s;
      gsap.to(num, { v: step.n, duration: 0.6, ease: "power2.out", onUpdate: () => (bidN.textContent = fmt(num.v)) });
      gsap.to(bid, { fontWeight: step.w, scale: step.sc, color: i >= 3 ? "var(--lv-amber)" : "var(--lv-page)", duration: 0.6, ease: "power3.out" });
      if (i > cur) gsap.fromTo(bid, { x: -6 }, { x: 0, duration: 0.4, ease: "elastic.out(1,0.3)" });
      let k = 0;
      OFFER_STEPS.forEach((s2, j) => {
        if (!s2.push) return;
        const el = pushes[k++];
        gsap.to(el, { autoAlpha: j <= i ? 1 : 0, y: j <= i ? 0 : 20, scale: j <= i ? 1 : 0.8, duration: 0.35, ease: "back.out(2)" });
      });
      cur = i;
      stepRef.current = i;
      // The first time the offer reaches its top, the page waits for an answer.
      // A jump from a button (goTo) passes through without stopping.
      if (i === 4 && !lockedOnce && st && motion.lenis() && !motion.isAuto()) {
        lockedOnce = true;
        motion.lock.lock(
          (d) => {
            if (d < 0) {
              endLock();
              motion.lock.unlockUp();
            } else {
              shake();
              tapHint();
              toast("先回他一句。這次不會真的出事。");
            }
          },
          {
            owner: "offer",
            root,
            skip: () => {
              endLock();
              motion.lock.unlock();
            },
          },
        );
        // Jump into the pin so a fast fling cannot carry the visitor past it.
        motion.lenis()?.scrollTo(st.start + (st.end - st.start) * 0.84, { immediate: true, force: true });
        root.classList.add(s.locked);
        gsap.to(q(`.${s.oprompt}`), { autoAlpha: 1, y: -6, duration: 0.4, delay: 0.3 });
        firstHint = setTimeout(() => {
          shake();
          tapHint();
        }, 700);
        hintTimer = setInterval(() => !answered && tapHint(), 4500);
      }
    };

    const ctx = gsap.context(() => {
      gsap.set(bid, { fontWeight: OFFER_STEPS[0].w });
      gsap.set(pushes, { autoAlpha: 0 });
      show(0);
      if (!reduce) {
        st = (
          gsap.timeline({
            scrollTrigger: { trigger: root, start: "top top", end: "+=320%", pin: true, onUpdate: (self) => show(offerStep(self.progress)) },
          }).scrollTrigger ?? null
        );
      }
    }, root);

    api.current = {
      answer(took) {
        if (answered) return;
        answered = true;
        const step = Math.max(0, cur);
        logLandingEvent("offer_answer", { answer: took ? "take" : "no", step });
        gsap.to(bid, { fontWeight: 100, scale: 0.9, color: "var(--lv-mute)", duration: 0.5 });
        endLock();
        if (motion.lock.isLocked("offer")) setTimeout(() => motion.lock.isLocked("offer") && motion.lock.unlock(), 1400);
        setAnswer({ took, step });
      },
      skip() {
        logLandingEvent("offer_answer", { answer: "skip", step: Math.max(0, cur) });
        endLock();
        if (motion.lock.isLocked("offer")) motion.lock.unlock();
        setSkipped(true);
      },
    };

    return () => {
      endLock();
      if (motion.lock.isLocked("offer")) motion.lock.unlock();
      ctx.revert();
    };
  }, [motion]);

  // The result: count up to the real number once it shows.
  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!answer || !root) return;
    const q = gsap.utils.selector(root);
    const out = q(`.${s.out}`)[0];
    const stat = q(`.${s.oStat}`)[0] as HTMLElement | undefined;
    const ctx = gsap.context(() => {
      if (motion.reduce()) {
        if (stat) stat.textContent = fmt(YOUTH_FRAUD_SUSPECTS);
        return;
      }
      gsap.from(out?.children ?? [], { y: 40, autoAlpha: 0, stagger: 0.08, duration: 0.6, ease: "power3.out" });
      if (answer.took) gsap.from(q(`.${s.stamp}`), { scale: 3, autoAlpha: 0, rotate: -40, duration: 0.4, ease: "power4.in", delay: 0.4 });
      const o = { v: 0 };
      gsap.to(o, { v: YOUTH_FRAUD_SUSPECTS, duration: 1.6, delay: 0.4, ease: "power2.out", onUpdate: () => stat && (stat.textContent = fmt(o.v)) });
    }, root);
    return () => ctx.revert();
  }, [answer, motion]);

  const st = answer ? OFFER_STEPS[answer.step] : null;
  const src = SOURCES.youthFraudSuspects;
  return (
    <section id="offer" className={s.offerSec} aria-labelledby="offerH">
      <div ref={ref} className={s.of}>
        <div className={s.from}>
          <i aria-hidden="true" />
          陌生帳號 · 徵 在家打工 · 剛剛
        </div>
        <h2 id="offerH" className={s.bid}>
          <span className={s.bidT}>{OFFER_STEPS[0].t}</span> <span className={`${s.n} ${s.bidN}`}>{fmt(OFFER_STEPS[0].n)}</span>
        </h2>
        <p className={s.bidSub}>{OFFER_STEPS[0].s}</p>
        <div className={s.push} aria-hidden="true">
          {OFFER_STEPS.filter((x) => x.push).map((x) => (
            <span key={x.push![0]} style={{ ["--left" as string]: `${x.push![1]}%`, top: `${x.push![2]}%` }}>
              {x.push![0]}
            </span>
          ))}
        </div>
        {!answer && !skipped ? (
          <div className={s.ans}>
            <button className={`${s.btn} ${s.amb}`} data-a="take" type="button" onClick={() => api.current?.answer(true)}>
              好，我做
            </button>
            <button className={s.btn} data-a="no" type="button" onClick={() => api.current?.answer(false)}>
              不接
            </button>
            <button className={s.oskip} type="button" onClick={() => api.current?.skip()}>
              跳過
            </button>
          </div>
        ) : null}
        <div className={s.otoast} role="status" />
        <div className={s.oprompt} aria-hidden="true">
          換你回他了，選一個<i>↓</i>
        </div>
        <Nudge ref={handRef} tone="light" />
        <div className={s.out} aria-live="polite" data-open={answer ? "" : undefined}>
          {answer && st ? (
            <>
              {answer.took ? (
                <>
                  <div className={s.notice}>
                    <small>銀行通知 · 存款帳戶</small>
                    <p>你的帳戶已列為警示帳戶，暫停所有交易。</p>
                    <span className={s.stamp}>警示帳戶</span>
                  </div>
                  <div className={s.big}>你不是被騙的人。你是嫌疑人。</div>
                </>
              ) : (
                <>
                  <div className={s.big}>
                    你在{st.t} {fmt(st.n)} 的時候說不。
                  </div>
                  <p>一直加價的工作，就不是工作。借出帳戶收款，帳戶被警示、被查的是你。</p>
                </>
              )}
              <div>
                <span className={`${s.num} ${s.oStat}`}>0</span>
              </div>
              <p>2025 年 1 到 8 月，警方查到 12 到 23 歲的詐欺嫌疑人有這麼多，大約 4 成 6 是車手。</p>
              <small>
                資料：
                <a href={src.url} target="_blank" rel="noopener noreferrer">
                  {src.issuer} {src.title}
                </a>
              </small>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
