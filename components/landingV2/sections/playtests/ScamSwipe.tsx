"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { SCAM_CARDS } from "../../data";
import { relTo } from "../../motion/Nudge";
import type { ChapterProps } from "./types";
import s from "../../landingV2.module.css";

/** 01 這是詐騙嗎: throw a message left (scam) or right (fine). */
export function ScamSwipe({ onPlayed, registerHint, hand, frame, reduce }: ChapterProps) {
  const [qi, setQi] = useState(0);
  const [ok, setOk] = useState(0);
  const [why, setWhy] = useState<{ right: boolean; scam: boolean; explain: string } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const stampRef = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const done = qi >= SCAM_CARDS.length;

  // Each new card slides in.
  useEffect(() => {
    const m = cardRef.current;
    if (!m || reduce()) return;
    gsap.fromTo(m, { y: 30, rotate: 3, autoAlpha: 0, x: 0 }, { y: 0, rotate: 0, autoAlpha: 1, duration: 0.5, ease: "power3.out" });
  }, [qi, reduce]);

  const answer = (sayScam: boolean) => {
    if (done || busy.current) return;
    const q = SCAM_CARDS[qi];
    const right = sayScam === q.isScam;
    if (right) setOk((n) => n + 1);
    setWhy({ right, scam: q.isScam, explain: q.explain });
    onPlayed();
    const m = cardRef.current;
    if (!m || reduce()) {
      setQi((i) => i + 1);
      return;
    }
    busy.current = true;
    gsap.killTweensOf(m);
    gsap.to(m, {
      x: sayScam ? -600 : 600,
      rotate: sayScam ? -25 : 25,
      autoAlpha: 0,
      duration: 0.45,
      ease: "power2.in",
      onComplete: () => {
        busy.current = false;
        gsap.set(m, { x: 0, rotate: 0 });
        setQi((i) => i + 1);
      },
    });
  };
  const answerRef = useRef(answer);
  useEffect(() => {
    answerRef.current = answer;
  });

  // Drag the card: past 100px it flies off.
  useEffect(() => {
    const m = cardRef.current;
    if (!m || done) return;
    let sx: number | null = null;
    const down = (e: PointerEvent) => {
      sx = e.clientX;
      gsap.killTweensOf(m);
      m.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      gsap.set(m, { x: dx, rotate: dx / 16 });
      const st = stampRef.current;
      if (st) {
        st.textContent = dx < 0 ? "詐騙" : "正常";
        st.dataset.kind = dx < 0 ? "scam" : "fine";
        st.style.opacity = String(Math.min(1, Math.abs(dx) / 120));
      }
    };
    const up = (e: PointerEvent) => {
      if (sx === null) return;
      const dx = e.clientX - sx;
      sx = null;
      if (Math.abs(dx) > 100) answerRef.current(dx < 0);
      else {
        gsap.to(m, { x: 0, rotate: 0, duration: 0.5, ease: "elastic.out(1,0.5)" });
        if (stampRef.current) stampRef.current.style.opacity = "0";
      }
    };
    m.addEventListener("pointerdown", down);
    m.addEventListener("pointermove", move);
    m.addEventListener("pointerup", up);
    m.addEventListener("pointercancel", up);
    return () => {
      m.removeEventListener("pointerdown", down);
      m.removeEventListener("pointermove", move);
      m.removeEventListener("pointerup", up);
      m.removeEventListener("pointercancel", up);
    };
  }, [qi, done]);

  // The nudge: press the card and drag it 130px left, then both spring back.
  useEffect(() => {
    registerHint(() => {
      const m = cardRef.current;
      const h = hand.current;
      const f = frame.current;
      if (!m || !h || !f || busy.current) return;
      const r = relTo(m, f);
      const tl = gsap.timeline();
      tl.set(h, { x: r.x + r.w / 2, y: r.y + r.h / 2, autoAlpha: 0, scale: 1 })
        .to(h, { autoAlpha: 1, duration: 0.25 })
        .to(h, { scale: 0.85, duration: 0.15 })
        .to(h, { x: `-=130`, duration: 0.6, ease: "power2.inOut" })
        .to(m, { x: -110, rotate: -7, duration: 0.6, ease: "power2.inOut" }, "<")
        .to(h, { x: `+=130`, duration: 0.5, ease: "back.out(1.6)" })
        .to(m, { x: 0, rotate: 0, duration: 0.5, ease: "back.out(1.6)" }, "<")
        .to(h, { autoAlpha: 0, scale: 1, duration: 0.2 });
      return tl;
    });
  }, [registerHint, hand, frame]);

  const q = SCAM_CARDS[Math.min(qi, SCAM_CARDS.length - 1)];
  return (
    <>
      <div>
        <p className={s.k}>01 / 05 · 詐騙線</p>
        <h3>
          三則訊息，
          <br />
          你分得出來嗎？
        </h3>
        <p className={s.lead}>把訊息往左丟是詐騙，往右丟是正常。內容都是真實手法改寫的。</p>
        <div className={s.qbtn}>
          <button className={`${s.btn} ${s.ghost}`} type="button" disabled={done} onClick={() => answer(true)}>
            ← 詐騙
          </button>
          <button className={`${s.btn} ${s.ghost}`} type="button" disabled={done} onClick={() => answer(false)}>
            正常 →
          </button>
        </div>
        <p className={s.why} aria-live="polite">
          {why ? (
            <>
              <b>
                {why.right ? "對。" : "不對。"}
                {why.scam ? "這則是詐騙" : "這則是正常訊息"}。
              </b>
              {why.explain}
            </>
          ) : null}
        </p>
      </div>
      <div className={s.qwrap} data-cur data-play>
        {done ? (
          <div className={`${s.qm} ${s.qmDone}`}>
            <small>結果</small>
            <p className={s.qmScore}>{ok} / 3</p>
            <p>完整版是 60 秒，能抓多少算多少。</p>
          </div>
        ) : (
          <div ref={cardRef} className={s.qm} key={q.id}>
            <small>{q.sender}</small>
            <p>{q.text}</p>
            <span ref={stampRef} className={s.stamp2} aria-hidden="true" />
          </div>
        )}
      </div>
    </>
  );
}
