import Link from "next/link";
import type { ReactNode } from "react";
import { MetroMap } from "@/components/map/MetroMap";
import { HashScroll } from "./HashScroll";
import type { ProgramCourse } from "@/lib/programView";
import { routeMapLines, transferRows, type RouteView } from "@/lib/routeMap";
import s from "./route.module.css";

export const ROUTE_COPY = {
  title: "路線",
  list: "清單",
  map: "路線圖",
  transfer: "轉乘站",
  transferIntro: "完成兩條相關的路線後解鎖，把學過的兩件事接在一起。這些站不教新東西。",
  mapHint: "每一條線是一門課，每個點是一個單元。按一個點看那一站。",
} as const;

/**
 * The one 路線 page (master fix Phase H, D20): /lines, /map and /transfer
 * were three pages for one thing. Here are the courses as a list (the
 * catalogue, or the 課程 board when 人生 is on) or as the network, and the
 * 轉乘站 under both. ?view=map picks the network; the view is a link, so it
 * works without script and can be shared. /transfer comes here (#transfer).
 *
 * `fit` lines the switch, the map and 轉乘站 up with the list under them:
 * "board" for the 課程 board (人生 on), "catalogue" for the catalogue.
 */
export function RouteHub({
  path,
  view,
  courses,
  list,
  framed = false,
  fit = "catalogue",
  aside = null,
}: {
  path: "/lines" | "/map";
  view: RouteView;
  courses: ProgramCourse[];
  list: ReactNode;
  framed?: boolean;
  fit?: "board" | "catalogue";
  /** A card above the list or map (user-flow E: the course-home student's way to 人生). */
  aside?: ReactNode;
}) {
  const transfers = transferRows(courses);
  return (
    <div className={s.hub} data-framed={framed || undefined} data-fit={fit}>
      <nav className={`${s.band} ${s.views}`} aria-label={ROUTE_COPY.title}>
        <Link href={path} className={s.view} aria-current={view === "list" ? "page" : undefined} scroll={false}>
          {ROUTE_COPY.list}
        </Link>
        <Link href={`${path}?view=map`} className={s.view} aria-current={view === "map" ? "page" : undefined} scroll={false}>
          {ROUTE_COPY.map}
        </Link>
        <a href="#transfer" className={s.jump}>
          {ROUTE_COPY.transfer}
        </a>
      </nav>

      {aside ? <div className={s.band}>{aside}</div> : null}

      {view === "map" ? (
        <section className={`${s.band} ${s.mapArea}`} aria-labelledby="route-map-h">
          <h1 id="route-map-h" className={s.h1}>
            {ROUTE_COPY.title}
          </h1>
          <p className={s.note}>{ROUTE_COPY.mapHint}</p>
          <div className={s.mapFrame}>
            <MetroMap lines={routeMapLines(courses)} />
          </div>
        </section>
      ) : (
        list
      )}

      <section id="transfer" className={`${s.band} ${s.transfer}`} aria-labelledby="transfer-h">
        <h2 id="transfer-h" className={s.h2}>
          {ROUTE_COPY.transfer}
        </h2>
        <p className={s.note}>{ROUTE_COPY.transferIntro}</p>
        <ul className={s.rows}>
          {transfers.map((t) => {
            const body = (
              <>
                <span className={s.pair} aria-hidden="true">
                  <span style={{ background: t.colors[0] }} />
                  <span style={{ background: t.colors[1] }} />
                </span>
                <span className={s.rowText}>
                  <span className={s.rowTitle}>{t.title}</span>
                  <span className={s.rowSub}>
                    {t.lines[0]} × {t.lines[1]}
                    {t.hint ? `，${t.hint}` : ""}
                  </span>
                </span>
                <span className={s.rowEnd}>{t.unlocked ? "進站" : "未解鎖"}</span>
              </>
            );
            return <li key={t.id}>{t.unlocked ? <Link href={`/transfer/${t.id}`} className={s.row}>{body}</Link> : <div className={s.row} data-locked="">{body}</div>}</li>;
          })}
        </ul>
      </section>
      {framed ? <HashScroll id="transfer" /> : null}
    </div>
  );
}
