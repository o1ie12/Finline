"use client";

import { track } from "@/lib/track";

/**
 * The first two minutes (user-flow spec C2, C3): when the start's last step
 * was done, kept in this tab, so the first choice after it can say how long
 * it took. Never throws.
 */
const START_AT = "fs_life_start_at";
const DAY = 24 * 60 * 60;

export type StartFrom = "game" | "landing" | "direct";

/**
 * Where the visitor came from, from ?from= (the game's result card sends
 * game, the landing's links send landing; a client-side link leaves no
 * referrer to read). Anything else is direct.
 */
export function startFrom(fromParam: string | null | undefined): StartFrom {
  return fromParam === "game" || fromParam === "landing" ? fromParam : "direct";
}

export function lifeStartDone(from: StartFrom): void {
  track("life_start_done", { from });
  try {
    sessionStorage.setItem(START_AT, String(Date.now()));
  } catch {
    // no storage: no first_choice
  }
}

/** The first choice after the start, once. */
export function firstChoice(): void {
  try {
    const at = Number(sessionStorage.getItem(START_AT));
    if (!at) return;
    sessionStorage.removeItem(START_AT);
    track("first_choice", { seconds: Math.min(DAY, Math.max(0, Math.round((Date.now() - at) / 1000))) });
  } catch {
    // the log never breaks the page
  }
}
