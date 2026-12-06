/**
 * Which tab a page belongs to (A3.7, 2026-12-06), for the tab bar and the
 * desktop sidebar (components/ui/TabBar.tsx). A practice run
 * (/line/<slug>/simulation?practice=1) is 練習, not 課程; a course page is
 * 課程, and so is 轉乘站 (/transfer); a join link is 組隊. `tabs` is the
 * list of tab paths shown, which depends on the flags.
 */
export function activeTab(path: string, search: string, tabs: readonly string[]): string | null {
  const practice = /^\/line\/[^/]+\/simulation\/?$/.test(path) && new URLSearchParams(search).get("practice") === "1";
  for (const t of tabs) {
    if (path === t || path.startsWith(`${t}/`)) return t;
  }
  if (practice && tabs.includes("/practice")) return "/practice";
  if ((path.startsWith("/line/") || path === "/transfer" || path.startsWith("/transfer/")) && tabs.includes("/map")) return "/map";
  if (path.startsWith("/join/") && tabs.includes("/groups")) return "/groups";
  return null;
}
