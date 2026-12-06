/**
 * The one 路線 page (master fix Phase H): what its two views and its 轉乘站
 * show, from the same courses the catalogue lists (lib/programView.ts).
 * Pure; tests/phaseH.test.ts.
 */
import { courseOutline } from "@/lib/curriculum";
import { getLine } from "@/lib/lines";
import type { ProgramCourse } from "@/lib/programView";
import { TRANSFER_STATIONS } from "@/lib/transferStations";
import type { MapLine } from "@/components/map/MetroMap";

export type RouteView = "list" | "map";

export function readRouteView(v: unknown): RouteView {
  return v === "map" ? "map" : "list";
}

/** The network: one line per course, one dot per module. Where to continue is ringed. */
export function routeMapLines(courses: readonly ProgramCourse[]): MapLine[] {
  return courses.map((c) => {
    const line = getLine(c.slug)!;
    const modules = courseOutline(c.slug).modules;
    return {
      slug: c.slug,
      name: c.name,
      vars: c.vars,
      color: line.color,
      progress: c.state === "done" ? "完成" : c.done > 0 ? `${c.done} / ${c.modules}` : `${c.modules} 站`,
      stations: modules.map((m) => {
        const status = m.index <= c.done ? ("done" as const) : c.next?.index === m.index && c.state === "started" ? ("current" as const) : ("todo" as const);
        return {
          key: `${c.slug}-${m.index}`,
          code: m.code,
          label: m.title,
          title: m.summary,
          status,
          href: status === "current" && c.nextHref ? c.nextHref : `/line/${c.slug}`,
          terminal: m.final,
          meta: `${m.minutes} 分鐘`,
        };
      }),
    };
  });
}

export interface TransferRow {
  id: string;
  title: string;
  lines: [string, string];
  colors: [string, string];
  unlocked: boolean;
  /** Said under a locked one. */
  hint: string | null;
}

/** 轉乘站, inline: unlocked once both of its lines are done. */
export function transferRows(courses: readonly ProgramCourse[]): TransferRow[] {
  const done = new Set(courses.filter((c) => c.state === "done").map((c) => c.slug));
  return TRANSFER_STATIONS.flatMap((t) => {
    const a = getLine(t.lineA);
    const b = getLine(t.lineB);
    if (!a || !b) return [];
    const unlocked = done.has(a.slug) && done.has(b.slug);
    return [{ id: t.id, title: t.title, lines: [a.name, b.name] as [string, string], colors: [a.color, b.color] as [string, string], unlocked, hint: unlocked ? null : `完成${a.name}和${b.name}後解鎖` }];
  });
}
