"use client";

/**
 * 全螢幕 on the 人生 screens (owner, 2026-12-13): the tabs stay beside 人生,
 * and this button is how a student puts them away. It sets data-life-full on
 * <html> (the frame and the home's own left card read it) and asks the browser
 * for real full screen where it has one (an iPhone does not; there the tabs
 * and the header still go). Nothing is stored: a reload, or leaving 人生,
 * brings the tabs back.
 */
import { useCallback, useEffect, useState } from "react";
import s from "./fullScreen.module.css";

const ATTR = "data-life-full";

export function FullScreenToggle({ className = "" }: { className?: string }) {
  const [full, setFull] = useState(false);

  const set = useCallback((on: boolean) => {
    setFull(on);
    const root = document.documentElement;
    if (on) root.setAttribute(ATTR, "");
    else root.removeAttribute(ATTR);
  }, []);

  useEffect(() => {
    // Esc (or the browser's own way out) leaves our full screen too.
    const onChange = () => {
      if (!document.fullscreenElement) set(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.documentElement.removeAttribute(ATTR);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    };
  }, [set]);

  const toggle = () => {
    const on = !full;
    set(on);
    const root = document.documentElement;
    if (on) void root.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  };

  return (
    <button type="button" className={`${s.btn} ${className}`} onClick={toggle} aria-pressed={full}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
        <path
          d={full ? "M7 2v5H2M11 2v5h5M7 16v-5H2M11 16v-5h5" : "M2 7V2h5M16 7V2h-5M2 11v5h5M16 11v5h-5"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {full ? "離開全螢幕" : "全螢幕"}
    </button>
  );
}
