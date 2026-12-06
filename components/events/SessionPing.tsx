"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { areaOf } from "@/lib/events";
import { track } from "@/lib/track";

/**
 * User-flow spec A3: one session_ping a minute while a tab is visible on
 * 人生, 練習 or 課程, so the funnel report can count minutes per area
 * (1 ping = 1 minute). Hidden tabs and other pages send nothing.
 */
export function SessionPing() {
  const path = usePathname();
  const area = path ? areaOf(path) : null;
  useEffect(() => {
    if (!area) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") track("session_ping", { area });
    }, 60_000);
    return () => window.clearInterval(id);
  }, [area]);
  return null;
}
