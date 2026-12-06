import { FLOW_V2 } from "@/lib/flags";
import { homeHref } from "@/lib/home";
import { lineModules, type LineMeta } from "@/lib/lines";
import type { ModuleMeta } from "@/lib/modules";
import type { StudentHome, StudentMode } from "@/lib/types";

/**
 * What each entry mode shows, derived from one content base.
 *
 * The two modes exist to serve two different partners from the same
 * material: one wants a student to reach an interactive decision without
 * required reading, the other wants the full curriculum-aligned path. They
 * are a *view*, not a second set of content — which is why everything here
 * is computed from the same `lineModules()` the full path already uses. If
 * this file ever starts holding content of its own, the modes have forked
 * and the whole arrangement has failed.
 */

/**
 * What a student gets before they have chosen. Simulation-first is the
 * product's intended starting point: reach a real decision without required
 * reading, and let the stations be there for whoever wants them.
 *
 * A student's mode is null until they first use the header toggle; there is
 * no separate picker step (there was one, at /mode, and it has been removed).
 * Until they pick, this constant decides what they see and where sign-in
 * lands them, so it stays load-bearing for every account that has never
 * touched the toggle.
 */
export const DEFAULT_MODE: StudentMode = "sim_first";

/**
 * Where a student lands when they arrive or sign in (user-flow spec, Phase
 * E): their home, 人生 (HOME_HREF) unless they chose 課程 (/map). The mode no
 * longer decides it. /dashboard and /simulate redirect to HOME_HREF.
 */
export function homeFor(home: StudentHome | null | undefined): string {
  return homeHref(home);
}

/** Mode to use before a student has picked one. */
export function effectiveMode(mode: StudentMode | null): StudentMode {
  // 06 G0: one mode. Everyone gets the default path (core stations required,
  // the rest optional); a stored choice no longer changes anything. A line
  // already completed stays completed (line_completions).
  if (FLOW_V2) return DEFAULT_MODE;
  return mode ?? DEFAULT_MODE;
}

/**
 * The stations a student must finish for the line to count as complete, in
 * this mode. sim_first requires core only; full requires all of them.
 *
 * Deliberately not called "visible" — in sim_first the deep stations are
 * still shown and still linked, they simply are not required. Conflating
 * "shown" with "required" is what made completion unreachable in sim_first:
 * the UI told students the deep stations were optional while the progress
 * model quietly kept demanding them.
 */
export function requiredStations(
  line: LineMeta,
  mode: StudentMode,
): ModuleMeta[] {
  const all = lineModules(line);
  // 10 PROG-1: one mode: every station of a line counts toward finishing it.
  if (FLOW_V2) return all;
  return mode === "sim_first" ? all.filter((m) => m.tier === "core") : all;
}

/** Stations present on the line but not on this mode's path. */
export function optionalStations(
  line: LineMeta,
  mode: StudentMode,
): ModuleMeta[] {
  if (FLOW_V2 || mode !== "sim_first") return [];
  return lineModules(line).filter((m) => m.tier === "deep");
}

/**
 * Whether reading is required before the simulation. In sim_first it never
 * is — that is the entire point of the mode.
 */
export function readingRequired(mode: StudentMode): boolean {
  return mode === "full";
}

export interface SimTip {
  moduleNumber: number;
  station: string;
  text: string;
}

/**
 * The inline tips shown inside a simulation in sim_first mode: one per core
 * station on that line, in station order.
 *
 * Falls back to `subtitle` where a station has no purpose-written `tip`, so
 * the mechanism works today and improves as real copy lands. Returns nothing
 * in full mode — a student who has read the stations does not need the same
 * sentences repeated back at them mid-decision.
 */
export function simTips(line: LineMeta, mode: StudentMode): SimTip[] {
  if (mode !== "sim_first") return [];
  return lineModules(line)
    .filter((m) => m.tier === "core")
    .map((m) => ({
      moduleNumber: m.number,
      station: m.station,
      text: m.tip ?? m.subtitle,
    }));
}
