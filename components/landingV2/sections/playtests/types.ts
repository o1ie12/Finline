import type { RefObject } from "react";

/** What the playtest frame gives each chapter (spec 6.4). */
export interface ChapterProps {
  /** This chapter is the one on screen. */
  active: boolean;
  /** The visitor played (the first real input). */
  onPlayed: () => void;
  /** The chapter's nudge: a timeline that moves the finger and acts out the gesture. */
  registerHint: (fn: () => gsap.core.Timeline | void) => void;
  /** The finger and the frame it is positioned in. */
  hand: RefObject<HTMLDivElement | null>;
  frame: RefObject<HTMLDivElement | null>;
  reduce: () => boolean;
}
