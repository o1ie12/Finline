"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { createLockManager, type LockManager } from "./lock";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

/** Layout effects on the client, nothing on the server. */
export const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type SectionId = "hero" | "tax" | "offer" | "playtests" | "games" | "groups" | "teachers" | "voices" | "partners" | "card";

export interface Motion {
  /** Lenis, once created (null in reduced motion and on the server). */
  lenis(): Lenis | null;
  /** prefers-reduced-motion, read when asked. */
  reduce(): boolean;
  /** innerWidth < 760, read when asked. */
  small(): boolean;
  /** Smooth-scroll to a section's top (its pin-spacer), then run its arrival. */
  goTo(id: SectionId): void;
  /** True while goTo is animating: sections must not lock on enter then. */
  isAuto(): boolean;
  /** What a section does when goTo lands on it (the playtests and the ring lock). */
  onArrive(id: SectionId, fn: () => void): () => void;
  lock: LockManager;
  /** Re-measure every trigger (after fonts and the hero scene are ready). */
  refresh(): void;
}

const Ctx = createContext<Motion | null>(null);

export function useMotion(): Motion {
  const m = useContext(Ctx);
  if (!m) throw new Error("useMotion outside MotionProvider");
  return m;
}

const isReduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSmall = () => typeof window !== "undefined" && window.innerWidth < 760;

/**
 * Lenis + ScrollTrigger for landing v2 (spec 4.3). Sections mount in order
 * and create their pins in their own layout effects, top to bottom; this
 * provider's effect runs after theirs, starts Lenis, attaches the lock's
 * listeners and refreshes once the fonts are in.
 */
/** The motion object: plain closures, created once per provider. */
function createMotion() {
  let lenis: Lenis | null = null;
  let auto: SectionId | null = null;
  const arrivals = new Map<SectionId, () => void>();
  const lock = createLockManager(() => lenis);
  const motion: Motion & { setLenis(l: Lenis | null): void; reset(): void } = {
    lenis: () => lenis,
    reduce: isReduced,
    small: isSmall,
    isAuto: () => auto !== null,
    onArrive(id, fn) {
      arrivals.set(id, fn);
      return () => {
        if (arrivals.get(id) === fn) arrivals.delete(id);
      };
    },
    goTo(id) {
      const el = document.getElementById(id);
      if (!el) return;
      // The section's first child is what pins; the section itself sits where
      // its pin-spacer does, so its top is where the pin starts. The
      // playtests land 2px inside so their trigger counts as entered.
      const y = el.getBoundingClientRect().top + window.scrollY + (id === "playtests" ? 2 : 0);
      const arrive = () => {
        auto = null;
        arrivals.get(id)?.();
      };
      if (lenis) {
        lock.unlock();
        auto = id;
        lenis.scrollTo(y, { duration: 1.8, onComplete: arrive });
      } else {
        window.scrollTo(0, y);
        arrive();
      }
    },
    lock,
    refresh: () => ScrollTrigger.refresh(),
    setLenis(l) {
      lenis = l;
    },
    reset() {
      auto = null;
    },
  };
  return motion;
}

/**
 * Lenis + ScrollTrigger for landing v2 (spec 4.3). Sections mount in order
 * and create their pins in their own layout effects, top to bottom; this
 * provider's effect runs after theirs, starts Lenis, attaches the lock's
 * listeners and refreshes once the fonts are in.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const [motion] = useState(createMotion);

  useIsoLayoutEffect(() => {
    let lenis: Lenis | null = null;
    let tick: ((t: number) => void) | null = null;
    if (!isReduced()) {
      lenis = new Lenis({ lerp: 0.09 });
      lenis.on("scroll", ScrollTrigger.update);
      tick = (t: number) => lenis?.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }
    motion.setLenis(lenis);
    const detach = motion.lock.attach();
    let alive = true;
    const fonts = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);
    void fonts.then(() => alive && ScrollTrigger.refresh());
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);
    return () => {
      alive = false;
      window.removeEventListener("load", onLoad);
      detach();
      if (tick) gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis?.destroy();
      motion.setLenis(null);
      motion.reset();
    };
  }, [motion]);

  return <Ctx.Provider value={motion}>{children}</Ctx.Provider>;
}
