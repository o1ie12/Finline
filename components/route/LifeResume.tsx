import Link from "next/link";
import s from "./route.module.css";

/**
 * On /map for a student whose home is 課程 (user-flow spec E): their life,
 * one line. With a save, where it stopped and 繼續; without one, the way in.
 */
export function LifeResume({ timeLabel }: { timeLabel: string | null }) {
  return timeLabel ? (
    <Link href="/life" className={s.resume}>
      <span className={s.resumeText}>你的人生停在 {timeLabel}</span>
      <span className={s.resumeGo}>繼續</span>
    </Link>
  ) : (
    <Link href="/life/start" className={s.resume}>
      <span className={s.resumeText}>也可以用人生的方式學</span>
      <span className={s.resumeGo} aria-hidden="true" />
    </Link>
  );
}
