"use client";

import type { EventName, EventProps } from "@/lib/events";

/**
 * Send one product event (user-flow spec A3). Fire and forget: never throws,
 * never waits. sendBeacon survives a page change; fetch with keepalive is the
 * fallback. Does nothing under automation (navigator.webdriver), so our
 * screenshot and playthrough scripts stay out of the numbers.
 */
export function track(name: EventName, props?: EventProps): void {
  try {
    if (typeof navigator === "undefined" || navigator.webdriver) return;
    const body = JSON.stringify({ name, props: props ?? {} });
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/events", blob)) return;
    void fetch("/api/events", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => undefined);
  } catch {
    // the log never breaks the page
  }
}
