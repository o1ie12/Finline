/**
 * The hover every button shares (2026-12-05, after the reel the owner sent):
 * the label rolls up to a fresh copy, and a forward arrow docked at the end
 * slides out right and back in from the left. CSS only, so it works in server
 * components; pointer devices only, nothing moves with reduced motion.
 * Put <Roll> round a button's label, and <Dock /> last in a button that goes
 * somewhere. The 人生 TapButton has its own copy (components/life/ui).
 */
import type { ReactNode } from "react";
import r from "./roll.module.css";

export function Roll({ children }: { children: ReactNode }) {
  return (
    <span className={r.roll}>
      <span>{children}</span>
    </span>
  );
}

function Arrow({ className }: { className: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function Dock() {
  return (
    <span className={r.dock} aria-hidden>
      <Arrow className={r.arrOut} />
      <Arrow className={r.arrIn} />
    </span>
  );
}
