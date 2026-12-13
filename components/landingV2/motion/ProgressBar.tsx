"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useIsoLayoutEffect } from "./MotionProvider";
import s from "../landingV2.module.css";

/** The 3px amber bar at the very top: page progress. */
export function ProgressBar() {
  const ref = useRef<HTMLDivElement>(null);
  useIsoLayoutEffect(() => {
    const st = ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => gsap.set(ref.current, { scaleX: self.progress }) });
    return () => st.kill();
  }, []);
  return <div ref={ref} className={s.bar} aria-hidden="true" />;
}
