"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ALLOWANCE, PROLOGUE_CARDS, PROLOGUE_START_BANK, PROLOGUE_START_CASH } from "@/lib/lifeGame/prologueCards";
import { walletAfterSave } from "../../data";
import { fmt } from "../../motion/plateau";
import { relTo, tapTo } from "../../motion/Nudge";
import type { ChapterProps } from "./types";
import s from "../../landingV2.module.css";

const PHONE = (() => {
  const card = PROLOGUE_CARDS.find((c) => c.id === "phonePlan");
  if (!card) throw new Error("landing v2: the prologue has no phonePlan card");
  return card;
})();

const SAVES = [
  { id: "most", label: "先存六成" },
  { id: "some", label: "先存三成" },
  { id: "none", label: "先不存" },
] as const;

type Step = { at: 1 } | { at: 2; saved: number } | { at: 3; result: string };

/** 05 第一個月: the real first month of 人生, three cards. */
export function FirstMonth({ onPlayed, registerHint, hand, frame, reduce, onFinish }: ChapterProps & { onFinish: () => void }) {
  const [step, setStep] = useState<Step>({ at: 1 });
  const [wallet, setWallet] = useState({ cash: PROLOGUE_START_CASH, bank: PROLOGUE_START_BANK, bill: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const shown = useRef({ ...wallet });
  const outs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const paint = () => {
      const v = [shown.current.cash, shown.current.bank, shown.current.bill];
      outs.current.forEach((el, i) => el && (el.textContent = fmt(v[i])));
    };
    if (reduce()) {
      shown.current = { ...wallet };
      paint();
      return;
    }
    const tw = gsap.to(shown.current, { ...wallet, duration: 0.8, ease: "power2.out", onUpdate: paint });
    return () => {
      tw.kill();
    };
  }, [wallet, reduce]);

  useEffect(() => {
    if (!cardRef.current || reduce()) return;
    gsap.fromTo(cardRef.current, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: "power3.out" });
  }, [step.at, reduce]);

  useEffect(() => {
    registerHint(() => {
      const bs = cardRef.current?.querySelectorAll(`.${s.btn}`);
      const h = hand.current;
      const f = frame.current;
      if (!bs?.length || !h || !f) return;
      const r = relTo(bs[0], f);
      const tl = gsap.timeline();
      tl.set(h, { x: r.x + r.w * 0.8, y: r.y + r.h + 50, autoAlpha: 0, scale: 1 }).to(h, { autoAlpha: 1, duration: 0.25 });
      tapTo(tl, h, r.x + r.w * 0.8, r.y + r.h / 2);
      tl.to(bs, { y: -6, duration: 0.14, yoyo: true, repeat: 1, stagger: 0.07 }, "<").to(h, { autoAlpha: 0, duration: 0.2 });
      return tl;
    });
  }, [registerHint, hand, frame]);

  const later = (fn: () => void) => (reduce() ? fn() : setTimeout(fn, 450));

  return (
    <>
      <div>
        <p className={s.k}>05 / 05 · 人生</p>
        <h3>
          人生的第一個月。
          <br />
          選一次看看。
        </h3>
        <p className={`${s.lead} ${s.long}`}>高二、16 歲、9 月。這是錢途「人生」的開頭，真的遊戲有 22 個月的高中，接著大學和出社會。</p>
        <div className={s.wal} aria-live="polite">
          {(["現金", "存款", "每月要付"] as const).map((label, i) => (
            <div key={label}>
              <small>{label}</small>
              <span ref={(el) => void (outs.current[i] = el)} className={s.num}>
                {fmt([PROLOGUE_START_CASH, PROLOGUE_START_BANK, 0][i])}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div ref={cardRef} className={s.month} data-play key={step.at}>
        {step.at === 1 ? (
          <>
            <div className={s.app}>
              <span>銀行 · 存款帳戶</span>
              <span>9 月 1 日</span>
            </div>
            <h4>零用錢 {fmt(ALLOWANCE)} 到了</h4>
            <p className={s.soft}>先存一部分再花，還是先放著？</p>
            <div className={s.opts}>
              {SAVES.map((o) => {
                const w = walletAfterSave(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    className={s.btn}
                    onClick={() => {
                      setWallet({ cash: w.cash, bank: w.bank, bill: 0 });
                      later(() => setStep({ at: 2, saved: w.saved }));
                    }}
                  >
                    {o.label} <span>{fmt(w.saved)}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : step.at === 2 ? (
          <>
            <div className={s.app}>
              <span>帳單</span>
              <span>9 月 5 日</span>
            </div>
            <h4>{PHONE.title}</h4>
            <p className={s.soft}>
              {step.saved ? `存起來了，${fmt(step.saved)} 從現金搬到存款。` : "先放著，現金多一點。"} {PHONE.body}
            </p>
            <div className={s.opts}>
              {PHONE.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={s.btn}
                  onClick={() => {
                    setWallet((w) => ({ ...w, bill: o.monthly?.amount ?? 0 }));
                    onPlayed();
                    later(() => setStep({ at: 3, result: o.result }));
                  }}
                >
                  {o.label} <span>/ 月</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className={s.app}>
              <span>月底</span>
              <span>9 月 30 日</span>
            </div>
            <h4>第一個月，過完了。</h4>
            <p className={s.soft}>
              {step.result} 下個月，學姊會問你要不要去飲料店打工。
            </p>
            <div className={s.opts}>
              <button type="button" className={`${s.btn} ${s.inkBtn}`} onClick={onFinish}>
                試玩結束，繼續往下 <span aria-hidden="true">→</span>
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
