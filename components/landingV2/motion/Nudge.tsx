"use client";

import type { Ref } from "react";
import gsap from "gsap";
import s from "../landingV2.module.css";

/**
 * The ghost finger (spec 4.5): a 46px disc with an amber center that acts out
 * the gesture a playtest wants. Never a pointer target, never read aloud.
 * Each playtest supplies the timeline; these helpers place and tap it.
 */
export function Nudge({ ref, tone = "dark" }: { ref?: Ref<HTMLDivElement>; tone?: "dark" | "light" }) {
  return <div ref={ref} className={tone === "light" ? `${s.hand} ${s.handLight}` : s.hand} aria-hidden="true" />;
}

/** An element's box relative to another (the nudge's positioned parent). */
export function relTo(el: Element, root: Element) {
  const a = el.getBoundingClientRect();
  const f = root.getBoundingClientRect();
  return { x: a.left - f.left, y: a.top - f.top, w: a.width, h: a.height };
}

/** Move the finger to (x, y) and press once, with a ring. */
export function tapTo(tl: gsap.core.Timeline, hand: Element, x: number, y: number, at?: gsap.Position) {
  tl.to(hand, { x, y, duration: 0.5, ease: "power2.inOut" }, at)
    .to(hand, { scale: 0.8, duration: 0.12, yoyo: true, repeat: 1 })
    .fromTo(hand, { "--ring": "0px" }, { "--ring": "22px", duration: 0.6 }, "<");
  return tl;
}

/**
 * Plays a nudge after `first` ms and every `every` ms (spec: first at 0.9 to
 * 1.1 s, then every 4.2 to 5.2 s) while `want()` is true. Returns the stop.
 */
export function repeatNudge(play: () => void, want: () => boolean, first: number, every: number): () => void {
  let t: ReturnType<typeof setTimeout> | null = null;
  const loop = (delay: number) => {
    t = setTimeout(() => {
      if (!want()) return;
      play();
      loop(every);
    }, delay);
  };
  loop(first);
  return () => {
    if (t) clearTimeout(t);
  };
}
