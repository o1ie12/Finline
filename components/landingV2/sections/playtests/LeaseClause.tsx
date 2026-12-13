"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { SOURCES } from "@/content/sources";
import { LEASE_CLAUSES, LEASE_RENT } from "../../data";
import { relTo } from "../../motion/Nudge";
import type { ChapterProps } from "./types";
import s from "../../landingV2.module.css";

/** 04 租約: find the clause that breaks the rule. */
export function LeaseClause({ onPlayed, registerHint, hand, frame, reduce }: ChapterProps) {
  const [found, setFound] = useState(false);
  const [wrongTry, setWrongTry] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const click = (i: number, el: HTMLElement) => {
    if (found) return;
    if (LEASE_CLAUSES[i].bad) {
      setFound(true);
      onPlayed();
    } else {
      setWrongTry(true);
      if (!reduce()) gsap.fromTo(el, { x: -6 }, { x: 0, duration: 0.5, ease: "elastic.out(1,0.3)" });
    }
  };

  // The nudge: the finger runs down the clauses and each one flashes amber.
  useEffect(() => {
    registerHint(() => {
      const cl = listRef.current ? Array.from(listRef.current.querySelectorAll<HTMLElement>(`.${s.cl}`)) : [];
      const h = hand.current;
      const f = frame.current;
      if (!cl.length || !h || !f) return;
      const r0 = relTo(cl[0], f);
      const tl = gsap.timeline();
      tl.set(h, { x: r0.x + r0.w - 40, y: r0.y + r0.h / 2, autoAlpha: 0, scale: 1 }).to(h, { autoAlpha: 1, duration: 0.25 });
      cl.forEach((c) => {
        const r = relTo(c, f);
        tl.to(h, { y: r.y + r.h / 2, duration: 0.35, ease: "power2.inOut" }).to(c, { backgroundColor: "var(--lv-amber-soft)", duration: 0.15, yoyo: true, repeat: 1 }, "<0.2");
      });
      tl.to(h, { autoAlpha: 0, duration: 0.2 });
      return tl;
    });
  }, [registerHint, hand, frame]);

  const src = SOURCES.leaseDeposit;
  return (
    <>
      <div>
        <p className={s.k}>04 / 05 · 租屋線</p>
        <h3>
          這份租約，
          <br />
          哪一條有問題？
        </h3>
        <p className={`${s.lead} ${s.long}`}>22 歲，第一次自己租房。點你覺得不對的那一條。</p>
        <p className={s.why} aria-live="polite">
          {found ? (
            <>
              <b>抓到了。</b>押金最多兩個月租金。三個月就超收了。
              <small className={s.src}>
                依內政部定型化契約規定，押金不得超過 2 個月租金。資料：
                <a href={src.url} target="_blank" rel="noopener noreferrer">
                  {src.title}
                </a>
              </small>
            </>
          ) : wrongTry ? (
            "這條是正常的。再找找看。"
          ) : null}
        </p>
      </div>
      <div className={s.lease} data-play>
        <h4>房屋租賃契約</h4>
        <small>雅房 · 月租 {LEASE_RENT.toLocaleString("en-US")}</small>
        <div ref={listRef} className={s.clauses}>
          {LEASE_CLAUSES.map((c, i) => (
            <button
              key={i}
              type="button"
              className={`${s.cl} ${found ? (c.bad ? s.clBad : s.clOk) : ""}`}
              onClick={(e) => click(i, e.currentTarget)}
            >
              <b>{i + 1}</b>
              {c.text}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
