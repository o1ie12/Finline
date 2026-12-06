"use client";

import Link from "next/link";
import { useEffect, type ComponentProps } from "react";
import type { EventName, EventProps } from "@/lib/events";
import { track } from "@/lib/track";

/** A link that logs one product event on click (user-flow spec B2). */
export function TrackedLink({ event, props, onClick, ...rest }: ComponentProps<typeof Link> & { event: EventName; props?: EventProps }) {
  return (
    <Link
      {...rest}
      onClick={(e) => {
        track(event, props);
        onClick?.(e);
      }}
    />
  );
}

const SEEN = "fs_landing_seen";

/** landing_view, once per visit (this tab's session). */
export function LandingView() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(SEEN)) return;
      sessionStorage.setItem(SEEN, "1");
    } catch {
      // no storage: log it anyway
    }
    track("landing_view");
  }, []);
  return null;
}
