"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import s from "../landingV2.module.css";

/**
 * The extra cursor dot (spec 5), pointer:fine only. The native cursor stays;
 * the dot grows over links, buttons and [data-cur].
 */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    const xs = gsap.quickTo(el, "x", { duration: 0.18, ease: "power3" });
    const ys = gsap.quickTo(el, "y", { duration: 0.18, ease: "power3" });
    const move = (e: PointerEvent) => {
      xs(e.clientX);
      ys(e.clientY);
    };
    const over = (e: PointerEvent) => {
      el.classList.toggle(s.curBig, Boolean((e.target as Element | null)?.closest?.("a, button, input, [data-cur]")));
    };
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerover", over);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", over);
    };
  }, []);
  return (
    <div ref={ref} className={s.cur} aria-hidden="true">
      <b />
    </div>
  );
}
