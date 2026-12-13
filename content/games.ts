/**
 * 遊戲 (rebuild Phase 2): the games a visitor can play with no account. Phase
 * 4 turns this into the whole catalogue (docs/rebuild.md section 7: 13 games,
 * hooks, tags, quick rounds); today it is the one game that already runs for
 * a guest. Words here are the ones /try/scam already uses.
 */
export interface OpenGame {
  id: string;
  href: string;
  title: string;
  /** What you do, in one line. */
  hook: string;
  /** The course line it belongs to, for its colour. */
  line: string;
}

export const OPEN_GAMES: readonly OpenGame[] = [
  {
    id: "scam",
    href: "/try/scam",
    title: "60 秒抓詐騙",
    hook: "一連串訊息傳進來：哪些是日常，哪些是詐騙話術。",
    line: "zhapian",
  },
];
