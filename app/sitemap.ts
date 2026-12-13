import type { MetadataRoute } from "next";
import { LINES } from "@/lib/lines";
import { SITE_URL } from "@/lib/site";
import { TABS_V2 } from "@/lib/flags";
import { LEGAL_CHANGES } from "@/lib/legal";

/**
 * 11 DOM-1: the public pages and the 12 line pages (plus each station's
 * optional article, at its clean address: a signed-out visitor gets the
 * article there, and ?read=1 is the same page). Nothing that needs a sign-in:
 * no 今天, no stations. /partnerships is left out until there is a partner.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  // A4.6 (2026-12-06): no "modified now" on every request. Only the two legal
  // pages carry a date, the date of their last recorded change; the rest leave
  // it out rather than guess.
  const legal = new Date(`${LEGAL_CHANGES[0].date}T00:00:00+08:00`);
  const page = (path: string, priority: number, lastModified?: Date) => ({ url: `${SITE_URL}${path}`, priority, ...(lastModified ? { lastModified } : {}) });
  return [
    page("/", 1),
    page("/lines", 0.9),
    // Rebuild Phase 2: 遊戲 is a public page once the four tabs are on.
    ...(TABS_V2 ? [page("/games", 0.8)] : []),
    page("/try/scam", 0.7),
    page("/about", 0.6),
    page("/teachers", 0.8),
    ...LINES.map((line) => page(`/teachers/${line.slug}`, 0.6)),
    page("/signup", 0.7),
    page("/privacy", 0.3, legal),
    page("/terms", 0.3, legal),
    page("/invest-replay", 0.4),
    page("/credits", 0.2),
    ...LINES.map((line) => page(`/line/${line.slug}`, 0.9)),
    ...LINES.flatMap((line) => line.stationModules.map((n) => page(`/line/${line.slug}/course/${n}`, 0.5))),
  ];
}
