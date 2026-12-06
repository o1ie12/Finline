"use client";

/**
 * A4.7 (2026-12-06): one reduced-motion setting for the whole site. Every
 * `motion` animation on every page follows the system's 減少動態效果 setting,
 * not only the 人生 screens (it used to sit in LifeShell).
 */
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export default function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
