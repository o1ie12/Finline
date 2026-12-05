import Link from "next/link";
import { TRACKS, type TrackId } from "@/content/curriculum";
import { Dock, Roll } from "@/components/ui/Roll";
import { TrackCard } from "@/components/ui/TrackCard";
import { lineLetters } from "@/lib/design/lineCode";
import b from "@/components/ui/board.module.css";
import { endStation, getLine } from "@/lib/lines";
import { getModule } from "@/lib/modules";
import type { ProgramCourse } from "@/lib/programView";
import s from "./courseBoard.module.css";

export interface BoardModule {
  index: number;
  title: string;
  summary: string;
  minutes: number;
}

/**
 * 課程 for a signed-in student (2026-12-05), in the landing's manner: the
 * course to continue as one large card (its units as a path), then every
 * course as the landing's line card, grouped by track. /lines keeps the
 * public catalogue.
 */
export function CourseBoard({ courses, current, modules }: { courses: ProgramCourse[]; current: ProgramCourse | null; modules: BoardModule[] }) {
  const coursesDone = courses.filter((c) => c.state === "done").length;
  const unitsAll = courses.reduce((n, c) => n + c.modules, 0);
  const tracks = (Object.keys(TRACKS) as TrackId[]).map((t) => ({ id: t, ...TRACKS[t], courses: courses.filter((c) => c.track === t) })).filter((t) => t.courses.length);
  const curLine = current ? getLine(current.slug) : undefined;

  return (
    <div className={b.page}>
      <div className={b.inner}>
        <header className={b.head}>
          <h1 className={b.title}>課程</h1>
          <p className={b.lede}>
            {courses.length} 門課、{unitsAll} 個單元。完成 {coursesDone} 門。
          </p>
        </header>

        {current && curLine ? (
          <section className={s.cont} style={current.vars} aria-labelledby="cont-h">
            <div className={s.contMain}>
              <p className={s.kicker}>
                <span className={s.code}>{lineLetters(curLine)}</span>
                {current.state === "started" ? "繼續上課" : "下一門課"}
              </p>
              <h2 id="cont-h" className={s.contName}>
                {current.name}
              </h2>
              <p className={s.contPromise}>{current.promise}</p>
              <div className={s.prog}>
                <span className={s.progTrack} aria-hidden>
                  <i style={{ width: `${Math.round((current.done / current.modules) * 100)}%` }} />
                </span>
                <span>
                  {current.done}/{current.modules} 單元 · 約 {current.minutes} 分鐘
                </span>
              </div>
              <div className={s.act}>
                <Link href={current.nextHref ?? `/line/${current.slug}`} className={s.go}>
                  <Roll>{current.state === "started" ? "繼續上課" : "開始這門課"}</Roll>
                  <Dock />
                </Link>
                <Link href={`/line/${current.slug}`} className={s.more}>
                  課程介紹
                </Link>
              </div>
            </div>
            <ol className={s.path}>
              {modules.map((m) => {
                const st = m.index <= current.done ? "done" : current.next && m.index === current.next.index ? "now" : "later";
                return (
                  <li key={m.index} className={s.unit} data-s={st}>
                    <span className={s.unitDot} aria-hidden>
                      {st === "done" ? (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      ) : null}
                    </span>
                    <span className={s.unitText}>
                      <span className={s.unitName}>{m.title}</span>
                      <span className={s.unitSum}>{m.summary}</span>
                    </span>
                    <span className={s.unitMin}>{st === "done" ? "完成" : `${m.minutes} 分`}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}

        {tracks.map((t) => (
          <section key={t.id} aria-labelledby={`track-${t.id}`}>
            <h2 id={`track-${t.id}`} className={b.groupTitle}>
              {t.name}
            </h2>
            <p className={b.groupBlurb}>{t.blurb}</p>
            <ul className={b.grid}>
              {t.courses.map((c) => {
                const line = getLine(c.slug)!;
                return (
                  <li key={c.slug}>
                    <TrackCard
                      line={line}
                      href={c.nextHref ?? `/line/${c.slug}`}
                      promise={c.promise}
                      stops={c.modules}
                      done={c.done}
                      ends={[getModule(line.stationModules[0])?.station ?? "", endStation(line).name]}
                      meta={`${c.modules} 個單元 · 約 ${c.minutes} 分鐘`}
                      action={c.state === "started" ? "繼續" : c.state === "done" ? "再看一次" : "開始"}
                      state={c.state === "done" ? "done" : c.state === "started" ? "now" : undefined}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
