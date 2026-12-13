import type { NextConfig } from "next";

/**
 * One mode (2026-11-02): the simulation is the course, everywhere. The
 * NEXT_PUBLIC_FLOW_V2=0 escape hatch remains for a rollback (set it, redeploy).
 */
const flowV2 = process.env.NEXT_PUBLIC_FLOW_V2 ?? "1";

/**
 * Google sign-in (2026-11-03): on by default now that Google OAuth is set up
 * in Supabase. It still needs SUPABASE_URL and SUPABASE_ANON_KEY at runtime
 * (lib/supabaseAuth.ts); without them the button stays hidden. Roll back
 * with NEXT_PUBLIC_GOOGLE_SIGNIN=0 and a redeploy.
 */
const googleSignin = process.env.NEXT_PUBLIC_GOOGLE_SIGNIN ?? "1";

/**
 * The life simulation in the main path (2026-11-12): off. The platform is a
 * course first; a module leads to the next module. NEXT_PUBLIC_LIFE_SIM=1
 * and a redeploy puts the simulation back between modules (lib/flags.ts).
 */
const lifeSim = process.env.NEXT_PUBLIC_LIFE_SIM ?? "0";

/**
 * The module player (2026-11-13): one question per screen, checked at once.
 * NEXT_PUBLIC_PLAYER=0 and a redeploy goes back to the one-page workspace.
 */
const player = process.env.NEXT_PUBLIC_PLAYER ?? "1";

/**
 * Finline 人生 (2026-12): on everywhere, production included (the owner's
 * go-live, 2026-12-05). NEXT_PUBLIC_LIFE_MAIN=0 in Vercel and a redeploy turns
 * it off again: the site goes back to exactly what it was (lib/flags.ts LIFE_MAIN).
 */
const lifeMain = process.env.NEXT_PUBLIC_LIFE_MAIN ?? "1";

/**
 * The motion landing (landing v2, 2026-12): on for preview builds and local
 * dev, off in production until the owners turn it on. An explicit
 * NEXT_PUBLIC_LANDING_V2 (0 or 1) wins (lib/flags.ts LANDING_V2).
 */
const landingV2 = process.env.NEXT_PUBLIC_LANDING_V2 ?? (process.env.VERCEL_ENV === "production" ? "0" : "1");

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_FLOW_V2: flowV2,
    NEXT_PUBLIC_GOOGLE_SIGNIN: googleSignin,
    NEXT_PUBLIC_LIFE_SIM: lifeSim,
    NEXT_PUBLIC_PLAYER: player,
    NEXT_PUBLIC_LIFE_MAIN: lifeMain,
    NEXT_PUBLIC_LANDING_V2: landingV2,
  },
  // 人生's character: the Rive runtime (1 MB gzipped) and the rig load once
  // and then come from the phone's cache. A4.5: only names that carry a
  // content hash (lib/lifeCharacter.ts RIG) are immutable, so a new file
  // always gets a new name.
  async headers() {
    return [
      {
        source: "/life/:file(rive\\.[0-9a-f]+\\.wasm|rive_fallback\\.[0-9a-f]+\\.wasm|people\\.[0-9a-f]+\\.riv)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },

  async redirects() {
    return [
      // 11 DOM-1: one production address. The old production hostname and
      // the bare domain go to www with a 308, keeping the path and query.
      // Preview deployments have their own hostnames and are not touched.
      // A signed-in student lands signed out (cookies belong to a host) and
      // logs back in with their six-digit code.
      {
        source: "/:path*",
        has: [{ type: "host", value: "finance-learn-tw.vercel.app" }],
        destination: "https://www.finlinetw.org/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "finlinetw.org" }],
        destination: "https://www.finlinetw.org/:path*",
        permanent: true,
      },
      // Old single-course URLs → their new line-scoped equivalents.
      // Modules 1–2 belong to 起薪線, 3 to 存錢線, 4 to 信用線, 5 to 投資線.
      { source: "/course/1", destination: "/line/qixin/course/1", permanent: true },
      { source: "/course/2", destination: "/line/qixin/course/2", permanent: true },
      { source: "/course/3", destination: "/line/cunqian/course/3", permanent: true },
      { source: "/course/4", destination: "/line/xinyong/course/4", permanent: true },
      { source: "/course/5", destination: "/line/touzi/course/5", permanent: true },
      { source: "/course", destination: "/lines", permanent: true },
      { source: "/simulation", destination: "/line/qixin/simulation", permanent: true },
    ];
  },
};

export default nextConfig;
