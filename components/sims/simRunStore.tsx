"use client";

/**
 * Which line's simulation has a finished run on this page (A3.9, 2026-12-06).
 * `useSimRun` marks a line when the server returns a run and clears it on
 * 再玩一次, so what the server page renders after the simulation (the
 * 「為什麼會這樣選」 card) appears only after a submission and goes away when
 * the student starts over.
 */
import { useSyncExternalStore, type ReactNode } from "react";

const finished = new Set<string>();
const listeners = new Set<() => void>();

export function markSimRun(lineSlug: string, done: boolean) {
  const had = finished.has(lineSlug);
  if (done === had) return;
  if (done) finished.add(lineSlug);
  else finished.delete(lineSlug);
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useSimRunDone(lineSlug: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => finished.has(lineSlug),
    () => false,
  );
}

/** Renders its children only once this line's simulation has a finished run. */
export function AfterSimRun({ lineSlug, children }: { lineSlug: string; children: ReactNode }) {
  return useSimRunDone(lineSlug) ? <>{children}</> : null;
}
