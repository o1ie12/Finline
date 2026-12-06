/**
 * Where a student lands (user-flow spec, Phase E; migration-37). Pure and
 * client-safe: the header, HomeLink and the sign-in routes share it.
 *
 *   life     人生 (HOME_HREF), the default
 *   courses  課程 (/map)
 *
 * fs_home mirrors the stored choice (non-httpOnly, like fs_mode) so client
 * links land right without a fetch. The database row is the truth.
 */
import { HOME_HREF, HOME_LABEL } from "@/lib/flags";
import type { StudentHome } from "@/lib/types";

export const HOME_COOKIE = "fs_home";
export const COURSES_HOME_HREF = "/map";

export function readHome(v: unknown): StudentHome | null {
  return v === "life" || v === "courses" ? v : null;
}

export function homeHref(home: StudentHome | null | undefined): string {
  return home === "courses" ? COURSES_HOME_HREF : HOME_HREF;
}

/** The landing's way back: 回到課程 for a course-home student, else the usual label. */
export function homeLabel(home: StudentHome | null | undefined): string {
  return home === "courses" ? "回到課程" : HOME_LABEL;
}

/**
 * A sign-up that starts from a course page (/lines, /line/…, or next=/map)
 * makes 課程 the home; from anywhere else 人生 stays.
 */
export function homeFromNext(next: string | null | undefined): StudentHome {
  if (!next) return "life";
  const p = next.split(/[?#]/)[0];
  return p === "/lines" || p.startsWith("/lines/") || p === "/map" || p.startsWith("/line/") ? "courses" : "life";
}
