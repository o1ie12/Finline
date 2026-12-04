"use client";

/**
 * Wraps every 人生 screen: the .life tokens, the game font (jf open 粉圓 as
 * Google Fonts' "Huninn", unicode-range subsets, loaded without blocking
 * paint) and motion that follows the system's reduced-motion setting.
 */
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import FontLink from "@/components/FontLink";
import "./life.css";

export const LIFE_FONT_HREF = "https://fonts.googleapis.com/css2?family=Huninn&display=swap";

export function LifeShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <FontLink href={LIFE_FONT_HREF} />
      <div className={`life ${className ?? ""}`}>{children}</div>
    </MotionConfig>
  );
}
