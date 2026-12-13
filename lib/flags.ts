/**
 * 06 G4: the one-mode flow (Part G). Inlined at build time from
 * NEXT_PUBLIC_FLOW_V2, which next.config.ts derives (on for preview builds,
 * off for production, an explicit value wins). Read it, never the env var.
 */
export const FLOW_V2 = process.env.NEXT_PUBLIC_FLOW_V2 === "1";

/**
 * The life simulation in the main path (2026-11-12). Off: a finished module
 * goes on to the next module, not to a month of the simulation; the 狀態 and
 * 行動 tabs, the life panel on the home page and the 人生 stop are not shown.
 * The engine, the saves and the /turn, /status and /moves pages stay; only
 * the links to them go. Inlined at build time from NEXT_PUBLIC_LIFE_SIM
 * (next.config.ts, off by default; =1 and a redeploy brings it back).
 */
export const LIFE_SIM = process.env.NEXT_PUBLIC_LIFE_SIM === "1";

/**
 * The module player (2026-11-13): one question per screen, checked at once
 * (components/player). On by default; NEXT_PUBLIC_PLAYER=0 and a redeploy
 * goes back to the one-page workspace (components/flow/StationWorkspace).
 */
export const PLAYER_V3 = process.env.NEXT_PUBLIC_PLAYER !== "0";

/**
 * Finline 人生 (2026-12): the life as the main product, with the 人生 / 練習 /
 * 課程 tabs, the Rive character and the game UI kit. Off = the site works
 * exactly as before. Inlined at build time from NEXT_PUBLIC_LIFE_MAIN, which
 * next.config.ts sets: on by default, production included (live since
 * 2026-12-05); an explicit NEXT_PUBLIC_LIFE_MAIN=0 turns it off.
 */
export const LIFE_MAIN = process.env.NEXT_PUBLIC_LIFE_MAIN === "1";

/**
 * A student's home (A3, 2026-12-06): /life when 人生 is on. /today only
 * redirects there, and the hop flashed the grey loading screen, so links go
 * straight to it.
 */
export const HOME_HREF = LIFE_MAIN ? "/life" : "/today";
export const HOME_LABEL = LIFE_MAIN ? "回到我的人生" : "回到我的學習";
/** The header's and footer's link home (master fix Phase F1). */
export const MY_HOME = LIFE_MAIN ? "我的人生" : "我的學習";

/**
 * The landing test (user-flow spec, Phase B, 2026-12-06): with this on, the
 * landing hero's main button is 先玩一局：60 秒抓詐騙 for half the visitors
 * (the fs_v cookie, proxy.ts) and 開始你的人生 for the rest. Off (default):
 * everyone sees today's hero and no variant is assigned. On in production
 * only for the club test week.
 */
export const LANDING_SPLIT = process.env.NEXT_PUBLIC_LANDING_SPLIT === "1";

/**
 * The motion landing (landing v2, 2026-12). Off: the current landing.
 * Inlined from NEXT_PUBLIC_LANDING_V2, which next.config.ts derives (on for
 * preview builds, off for production, an explicit value wins). When on, it
 * takes the signed-out landing over from the LANDING_SPLIT hero test.
 */
export const LANDING_V2 = process.env.NEXT_PUBLIC_LANDING_V2 === "1";

/**
 * Landing v2 testimonials are invented placeholders. Never on in production.
 * Read on the server only (app/(site)/page.tsx): VERCEL_ENV is not inlined
 * into the browser, so a client read would be wrong.
 */
export const SHOW_PLACEHOLDER_VOICES =
  process.env.NEXT_PUBLIC_VOICES_PLACEHOLDERS === "1" && process.env.VERCEL_ENV !== "production";
