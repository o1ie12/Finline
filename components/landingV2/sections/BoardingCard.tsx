"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import gsap from "gsap";
import { PROLOGUE_MONTHS, PROLOGUE_START_BANK, PROLOGUE_START_CASH } from "@/lib/lifeGame/prologueCards";
import { fmt } from "../motion/plateau";
import { useIsoLayoutEffect, useMotion } from "../motion/MotionProvider";
import { logLandingEvent } from "@/lib/landingEvents";
import s from "../landingV2.module.css";

/** Where the nickname waits for the sign-up form (never a URL, never sent from here). */
export const NICK_DRAFT_KEY = "finline:nickDraft";
const NICK_MAX = 8;

/** 10. The boarding card (spec 6.10): pick a nickname on a card, then sign in. */
export function BoardingCard({ googleOn }: { googleOn: boolean }) {
  const motion = useMotion();
  const ref = useRef<HTMLElement>(null);
  const kick = useRef<() => void>(() => undefined);
  const typed = useRef(false);
  const [nick, setNick] = useState("");

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    try {
      const saved = sessionStorage.getItem(NICK_DRAFT_KEY);
      if (saved) setNick(saved.slice(0, NICK_MAX));
    } catch {
      // storage off: the card starts empty
    }
    const card = root.querySelector<HTMLElement>(`.${s.c3d}`);
    const stage = root.querySelector<HTMLElement>(`.${s.cstage}`);
    if (!card || !stage) return;
    const reduce = motion.reduce();
    const st = { ry: reduce ? -12 : 540, rx: 8, vel: 0, drag: false, x: 0 };
    kick.current = () => {
      if (!reduce) st.vel += 6;
    };
    const glares = card.querySelectorAll<HTMLElement>(`.${s.glare}`);
    const down = (e: PointerEvent) => {
      st.drag = true;
      st.x = e.clientX;
      stage.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const r = card.getBoundingClientRect();
      const gx = ((e.clientX - r.left) / r.width) * 100;
      const gy = ((e.clientY - r.top) / r.height) * 100;
      glares.forEach((g) => {
        g.style.setProperty("--gx", `${gx}%`);
        g.style.setProperty("--gy", `${gy}%`);
      });
      st.rx = 8 - (gy / 100 - 0.5) * 16;
      if (!st.drag) return;
      const dx = e.clientX - st.x;
      st.x = e.clientX;
      st.ry += dx * 0.5;
      st.vel = dx * 0.5;
    };
    const up = () => (st.drag = false);
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    const tick = () => {
      if (!st.drag) {
        st.ry += st.vel;
        st.vel *= 0.93;
      }
      gsap.set(card, { rotateY: st.ry, rotateX: st.rx });
    };
    let ticking = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !ticking) (gsap.ticker.add(tick), (ticking = true));
      else if (!e.isIntersecting && ticking) (gsap.ticker.remove(tick), (ticking = false));
    });
    io.observe(stage);
    tick();
    const ctx = gsap.context(() => {
      if (!reduce) gsap.to(st, { ry: -14, ease: "power3.out", scrollTrigger: { trigger: root, start: "top 85%", end: "top 20%", scrub: 1 } });
    }, root);
    return () => {
      io.disconnect();
      if (ticking) gsap.ticker.remove(tick);
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      ctx.revert();
    };
  }, [motion]);

  const onNick = (v: string) => {
    const clean = v.slice(0, NICK_MAX);
    setNick(clean);
    kick.current();
    try {
      if (clean.trim()) sessionStorage.setItem(NICK_DRAFT_KEY, clean.trim());
      else sessionStorage.removeItem(NICK_DRAFT_KEY);
    } catch {
      // storage off: nothing to carry over
    }
    if (!typed.current) {
      typed.current = true;
      logLandingEvent("card_nick_typed");
    }
  };

  return (
    <section id="card" ref={ref} className={s.cardSec} aria-labelledby="cardH">
      <div>
        <h2 id="cardH">拿你的卡。</h2>
        <p className={s.sub}>
          {googleOn ? "取一個暱稱，卡就是你的。用 Google 帳號，或老師給你的登入代碼。學生永遠免費。" : "取一個暱稱，卡就是你的。用老師給你的登入代碼開始。學生永遠免費。"}
        </p>
        <div className={s.signF}>
          <label>
            暱稱（不要用本名）
            <input value={nick} onChange={(e) => onNick(e.target.value)} maxLength={NICK_MAX} placeholder="小宇" autoComplete="off" name="nickname" />
          </label>
          {googleOn ? (
            <a className={`${s.btn} ${s.amb}`} href="/api/auth/google/start?intent=signin" onClick={() => logLandingEvent("signin_click", { method: "google" })}>
              用 Google 帳號開始 <i aria-hidden="true">→</i>
            </a>
          ) : null}
          <Link className={`${s.btn} ${s.ghostLight}`} href="/signup#login" onClick={() => logLandingEvent("signin_click", { method: "code" })}>
            我有登入代碼
          </Link>
          <Link className={s.textLink} href="/life/start?from=landing" onClick={() => logLandingEvent("guest_start_click", { from: "card" })}>
            先玩一局（不用註冊）
          </Link>
          {googleOn ? (
            <p className={s.note}>
              登入即代表你同意<Link href="/terms">《服務條款》</Link>與<Link href="/privacy">《隱私權政策》</Link>。
            </p>
          ) : null}
        </div>
      </div>
      <div className={s.cstage} data-cur data-play aria-hidden="true">
        <div className={s.c3d}>
          <div className={`${s.face} ${s.faceF}`}>
            <div className={s.glare} />
            <div className={s.row}>
              <span className={s.wm}>錢途</span>
              <span className={s.chipx} />
            </div>
            <div>
              <div className={s.nick}>{nick.trim() || "你的暱稱"}</div>
              <div className={s.meta}>
                <span>16 歲 · 高二 · 9 月</span>
                <span>學生 · 免費</span>
              </div>
            </div>
          </div>
          <div className={`${s.face} ${s.faceB}`}>
            <div className={s.glare} />
            <div className={s.row}>
              <span className={s.wm}>錢途</span>
              <span className={s.en}>FINLINE</span>
            </div>
            <div className={s.back}>
              現金 {fmt(PROLOGUE_START_CASH)}
              <br />
              存款 {fmt(PROLOGUE_START_BANK)}
              <br />
              接下來 {PROLOGUE_MONTHS} 個月，看你怎麼選。
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
