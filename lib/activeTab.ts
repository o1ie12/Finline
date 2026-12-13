/**
 * Which tab a page belongs to (A3.7, 2026-12-06), for the tab bar and the
 * desktop sidebar (components/ui/TabBar.tsx). A practice run
 * (/line/<slug>/simulation?practice=1) is 練習, not 課程; a course page is
 * 課程, and so is 轉乘站 (/transfer); a join link is 組隊. `tabs` is the
 * list of tab paths shown, which depends on the flags.
 *
 * Rebuild Phase 2 (the four tabs: / /games /life /map): 首頁 is the landing
 * only; 遊戲 holds a practice run, the no-account game (/try/…), 歷史回放 and
 * 組隊 (which opens from 遊戲); 課程 holds the public catalogue (/lines) too.
 */
export function activeTab(path: string, search: string, tabs: readonly string[]): string | null {
  const isPractice = new URLSearchParams(search).get("practice") === "1";
  const practice = /^\/line\/[^/]+\/simulation\/?$/.test(path) && isPractice;
  const games = tabs.includes("/games");
  // With the four tabs a task-set ending played as practice (/end?practice=1) is a game too.
  const game = games && /^\/line\/[^/]+\/(simulation|end)\/?$/.test(path) && isPractice;
  for (const t of tabs) {
    if (t === "/") continue;
    if (path === t || path.startsWith(`${t}/`)) return t;
  }
  if (practice && tabs.includes("/practice")) return "/practice";
  if (games) {
    if (game || path.startsWith("/try/") || path === "/invest-replay" || path === "/practice") return "/games";
    if (path === "/groups" || path.startsWith("/groups/") || path.startsWith("/join/")) return "/games";
  }
  if ((path.startsWith("/line/") || path === "/transfer" || path.startsWith("/transfer/")) && tabs.includes("/map")) return "/map";
  if (games && (path === "/lines" || path.startsWith("/lines/"))) return "/map";
  if (path.startsWith("/join/") && tabs.includes("/groups")) return "/groups";
  if (path === "/" && tabs.includes("/")) return "/";
  return null;
}
