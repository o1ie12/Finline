import type Lenis from "lenis";

/**
 * The scroll lock (spec 4.4): one lock at a time. While locked, Lenis is
 * stopped and one set of global listeners turns wheel, swipe and keys into
 * handler(dir), throttled to one call per 750 ms. Locks exist only when Lenis
 * does (never in reduced motion).
 */
export type LockHandler = (dir: 1 | -1) => void;
export interface LockOptions {
  owner: string;
  /** Called on every downward wheel event instead of the handler (the ring spins). */
  raw?: (deltaY: number) => void;
  /** Esc, or focus leaving the locked section. */
  skip?: () => void;
  /** The locked section: Tab out of it calls skip(). */
  root?: HTMLElement | null;
}

export interface LockManager {
  lock(handler: LockHandler, opts: LockOptions): void;
  unlock(): void;
  unlockUp(): void;
  isLocked(owner?: string): boolean;
  /** Attaches the global listeners; returns the detach function. */
  attach(): () => void;
}

const THROTTLE_MS = 750;
/** Swipes that start on these are play, not scrolling. */
const INTERACTIVE = "[data-play], input, button, a";

export function createLockManager(getLenis: () => Lenis | null): LockManager {
  let on = false;
  let handler: LockHandler | null = null;
  let opts: LockOptions | null = null;
  let until = 0;
  let touchY: number | null = null;
  let touchOnPlay = false;

  const push = (dir: 1 | -1) => {
    if (!on || performance.now() < until) return;
    until = performance.now() + THROTTLE_MS;
    handler?.(dir);
  };

  const onWheel = (e: WheelEvent) => {
    if (!on) return;
    if (opts?.raw && e.deltaY > 0) {
      opts.raw(e.deltaY);
      return;
    }
    if (Math.abs(e.deltaY) > 6) push(e.deltaY > 0 ? 1 : -1);
  };
  const onTouchStart = (e: TouchEvent) => {
    touchY = e.touches[0]?.clientY ?? null;
    touchOnPlay = Boolean((e.target as Element | null)?.closest?.(INTERACTIVE));
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (touchY === null || !on) return;
    const dy = touchY - (e.changedTouches[0]?.clientY ?? touchY);
    touchY = null;
    if (Math.abs(dy) > 50 && !touchOnPlay) push(dy > 0 ? 1 : -1);
  };
  const onKey = (e: KeyboardEvent) => {
    if (!on) return;
    const target = e.target as HTMLElement | null;
    // Space and arrows inside a field or a slider belong to it.
    const inField = target?.closest?.("input, textarea, select");
    if (!inField && ["ArrowDown", "PageDown", " "].includes(e.key)) {
      e.preventDefault();
      push(1);
    } else if (!inField && ["ArrowUp", "PageUp"].includes(e.key)) {
      e.preventDefault();
      push(-1);
    } else if (e.key === "Escape") {
      opts?.skip?.();
    }
  };
  // A keyboard user is never stuck: focus leaving the locked section skips it.
  const onFocusIn = (e: FocusEvent) => {
    if (!on || !opts?.root) return;
    const t = e.target as Node | null;
    if (t && !opts.root.contains(t) && t !== document.body) opts.skip?.();
  };

  const api: LockManager = {
    lock(h, o) {
      const lenis = getLenis();
      if (!lenis) return;
      on = true;
      handler = h;
      opts = o;
      until = 0;
      lenis.scrollTo(window.scrollY, { immediate: true, force: true });
      lenis.stop();
    },
    unlock() {
      on = false;
      handler = null;
      opts = null;
      getLenis()?.start();
    },
    unlockUp() {
      api.unlock();
      const lenis = getLenis();
      lenis?.scrollTo(window.scrollY - window.innerHeight * 0.5);
    },
    isLocked(owner) {
      return on && (owner === undefined || opts?.owner === owner);
    },
    attach() {
      window.addEventListener("wheel", onWheel, { passive: true });
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchend", onTouchEnd, { passive: true });
      window.addEventListener("keydown", onKey);
      document.addEventListener("focusin", onFocusIn);
      return () => {
        window.removeEventListener("wheel", onWheel);
        window.removeEventListener("touchstart", onTouchStart);
        window.removeEventListener("touchend", onTouchEnd);
        window.removeEventListener("keydown", onKey);
        document.removeEventListener("focusin", onFocusIn);
        on = false;
      };
    },
  };
  return api;
}
