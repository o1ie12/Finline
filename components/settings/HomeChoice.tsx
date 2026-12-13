"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { TABS_V2 } from "@/lib/flags";
import type { StudentHome } from "@/lib/types";
import st from "./settings.module.css";

const OPTIONS: { id: StudentHome; label: string }[] = [
  // Rebuild Phase 2: 遊戲 is a home once the four tabs are on (migration-38).
  ...(TABS_V2 ? [{ id: "games" as const, label: "遊戲" }] : []),
  { id: "life", label: "人生" },
  { id: "courses", label: "課程" },
];
const SAVED: Record<StudentHome, string> = {
  games: "之後打開錢途，會先到遊戲。",
  life: "之後打開錢途，會先到人生。",
  courses: "之後打開錢途，會先到課程。",
};

/**
 * 打開錢途時先到 (user-flow spec E2): 人生 or 課程 (and 遊戲 with the four tabs), saved through
 * POST /api/account/home. A radiogroup: arrow keys move and choose.
 */
export function HomeChoice({ initial }: { initial: StudentHome }) {
  const [home, setHome] = useState<StudentHome>(initial);
  const [note, setNote] = useState<string | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  async function choose(next: StudentHome) {
    if (next === home) return;
    const before = home;
    setHome(next);
    setNote(null);
    try {
      const res = await fetch("/api/account/home", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ home: next }) });
      if (!res.ok) throw new Error(String(res.status));
      setNote(SAVED[next]);
    } catch {
      setHome(before);
      setNote("沒有存到，再試一次。");
    }
  }

  function move(e: KeyboardEvent, i: number) {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + OPTIONS.length) % OPTIONS.length;
    refs.current[n]?.focus();
    void choose(OPTIONS[n].id);
  }

  return (
    <>
      <div role="radiogroup" aria-label="打開錢途時先到" className={st.seg}>
        {OPTIONS.map((o, i) => (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={home === o.id}
            tabIndex={home === o.id ? 0 : -1}
            className={st.segOption}
            onClick={() => void choose(o.id)}
            onKeyDown={(e) => move(e, i)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className={st.hint} role="status">
        {note ?? ""}
      </p>
    </>
  );
}
