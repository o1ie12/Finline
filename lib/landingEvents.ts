"use client";

import { track } from "@/lib/track";
import type { EventName, EventProps } from "@/lib/events";

/**
 * Landing v2's events (spec section 9). product_events (migration-36) is live,
 * so they go through track(); the allowlist in lib/events.ts drops anything
 * else. Never a nickname or any free text. Logged to the console in dev.
 */
export function logLandingEvent(name: EventName, props?: EventProps): void {
  if (process.env.NODE_ENV === "development") console.debug("[landing]", name, props ?? {});
  track(name, props);
}
