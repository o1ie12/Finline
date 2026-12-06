"use client";

/**
 * Wraps every 人生 screen: the .life tokens (the site's own fonts, nothing
 * extra to download). Reduced motion is set once for the whole site in the
 * root layout (components/MotionRoot.tsx, A4.7).
 */
import type { ReactNode } from "react";
import "./life.css";

export function LifeShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`life ${className ?? ""}`}>{children}</div>
  );
}
