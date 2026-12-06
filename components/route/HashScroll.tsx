"use client";

import { useEffect } from "react";

/**
 * In the signed-in frame the 路線 page scrolls inside its own box, and the
 * browser's jump to #transfer (from /transfer) does not always reach it.
 * This brings the section into view once, when the page opens with the hash.
 */
export function HashScroll({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [id]);
  return null;
}
