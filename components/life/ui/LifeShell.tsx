"use client";

/**
 * Wraps every 人生 screen: the .life tokens (the site's own fonts, nothing
 * extra to download) and motion that follows the system's reduced-motion
 * setting.
 */
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import "./life.css";

export function LifeShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className={`life ${className ?? ""}`}>{children}</div>
    </MotionConfig>
  );
}
