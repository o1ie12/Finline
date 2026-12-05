/**
 * 人生 home: the whole life on one strip (high school, 18 to 22, working
 * life) with a pin where the player is. High school moves a month a turn,
 * 18 to 22 a year a card; the adult part has no end, so its pin moves with age.
 */
import type { LifeView } from "@/lib/lifeGame/lifeView";
import s from "./lifeStrip.module.css";

export function LifeStrip({ view }: { view: LifeView }) {
  const p = view.prologue;
  const b = view.bridge;
  const young = b?.path === "work" ? "工作" : b?.path === "university" ? "大學" : "十八歲";
  const segs = [
    { id: "school", label: "高中", ages: "16–18", steps: p?.months ?? 22 },
    { id: "young", label: young, ages: "18–22", steps: 4 },
    { id: "adult", label: "出社會", ages: "22 歲以後", steps: 1 },
  ];
  const now = view.stage === "prologue" ? 0 : view.stage === "bridge" ? 1 : 2;
  const frac =
    view.stage === "prologue" && p
      ? p.month / p.months
      : view.stage === "bridge" && b
        ? b.year / 4
        : Math.min(0.92, Math.max(0.04, (view.ageYears - 22) / 10));
  const pct = `${Math.round(frac * 1000) / 10}%`;

  return (
    <ol className={s.strip} aria-label="人生進度">
      {segs.map((sg, i) => (
        <li key={sg.id} className={s.seg} data-seg={sg.id} data-state={i < now ? "done" : i === now ? "now" : "next"}>
          <span className={s.track} style={{ "--steps": sg.steps } as React.CSSProperties} aria-hidden>
            <span className={s.fill} style={i === now ? { width: pct } : undefined} />
            {i === now ? <span className={s.pin} style={{ left: pct }} /> : null}
          </span>
          <span className={s.label}>
            {sg.label}
            <span className={s.ages}>{sg.ages}</span>
            {i === now ? <span className="sr-only">，你在這裡</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
