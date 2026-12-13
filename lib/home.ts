/**
 * Where a student lands (user-flow spec, Phase E; migration-37). Pure and
 * client-safe: the header, HomeLink and the sign-in routes share it.
 *
 *   life     人生 (HOME_HREF), the default of every account made before the rebuild
 *   courses  課程 (/map)
 *   games    遊戲 (/games): rebuild Phase 2, migration-38. A new account gets
 *            it with NEXT_PUBLIC_TABS_V2; a student who has a home keeps it.
 *
 * fs_home mirrors the stored choice (non-httpOnly, like fs_mode) so client
 * links land right without a fetch. The database row is the truth.
 */
import { HOME_HREF, HOME_LABEL, TABS_V2 } from "@/lib/flags";
import type { StudentHome } from "@/lib/types";

export const HOME_COOKIE = "fs_home";
export const COURSES_HOME_HREF = "/map";
export const GAMES_HOME_HREF = "/games";

export function readHome(v: unknown): StudentHome | null {
  return v === "life" || v === "courses" || v === "games" ? v : null;
}

/** `v2`: the four-tab frame is on (the flag); without it 遊戲 has no page and the student lands on 人生. */
export function homeHref(home: StudentHome | null | undefined, v2: boolean = TABS_V2): string {
  if (home === "courses") return COURSES_HOME_HREF;
  if (home === "games" && v2) return GAMES_HOME_HREF;
  return HOME_HREF;
}

/** The landing's way back: 回到課程 for a course-home student, else the usual label. */
export function homeLabel(home: StudentHome | null | undefined, v2: boolean = TABS_V2): string {
  if (home === "courses") return "回到課程";
  if (home === "games" && v2) return "回到遊戲";
  return HOME_LABEL;
}

/**
 * The home a new account starts with, from where it signed up: a course page
 * (/lines, /line/…, or next=/map) makes it 課程. From anywhere else it is
 * 人生; with the four tabs on (`v2`) it is 遊戲, unless the sign-up came from
 * the life itself (/life…), which stays 人生.
 */
export function homeFromNext(next: string | null | undefined, v2: boolean = TABS_V2): StudentHome {
  const p = next ? next.split(/[?#]/)[0] : "";
  if (p === "/lines" || p.startsWith("/lines/") || p === "/map" || p.startsWith("/line/")) return "courses";
  if (!v2) return "life";
  return p === "/life" || p.startsWith("/life/") ? "life" : "games";
}
