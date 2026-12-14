/**
 * The product event allowlist (user-flow spec, Phase A3). Pure, tested
 * (tests/events.test.ts). An event outside the list is dropped; a prop not
 * listed for its event is dropped; a listed prop with the wrong shape drops
 * the prop. Nothing here can hold a name, a code, a school or free text.
 */
import { isLineSlug } from "@/lib/lines";

type Check = (v: unknown) => boolean;

const oneOf =
  (...xs: readonly string[]): Check =>
  (v) =>
    typeof v === "string" && xs.includes(v);
/** A whole number from 0 to max (counts, seconds). */
const count =
  (max: number): Check =>
  (v) =>
    typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
const bool: Check = (v) => typeof v === "boolean";
/** A chapter part key, e.g. 「xuedai:2」. */
const partKey: Check = (v) => typeof v === "string" && /^[a-z]{2,20}:\d{1,2}$/.test(v);
const line: Check = (v) => isLineSlug(v);

export const EVENTS = {
  landing_view: {},
  hero_click: { target: oneOf("game", "life") },
  courses_link_click: {},
  game_start: { game: oneOf("scam") },
  game_done: { game: oneOf("scam"), caught: count(100), total: count(100) },
  game_to_life: {},
  life_start_done: { from: oneOf("game", "landing", "direct") },
  first_choice: { seconds: count(24 * 60 * 60) },
  guest_wall: {},
  signup_done: { had_guest_life: bool },
  chapter_open: { key: partKey },
  chapter_done: { key: partKey },
  practice_play: { line },
  practice_locked_tap: { line },
  home_set: { home: oneOf("life", "courses") },
  session_ping: { area: oneOf("life", "practice", "courses") },
  // Landing v2 (2026-12): the motion landing. No nickname, ever.
  landing_v2_view: { small: bool },
  hero_walk_progress: { pct: oneOf("25", "50", "75", "100") },
  offer_answer: { answer: oneOf("take", "no", "skip"), step: count(4) },
  playtest_enter: { via: oneOf("scroll", "button") },
  playtest_played: { n: count(5) },
  playtest_exit: { via: oneOf("done", "skip", "esc", "up"), lastChapter: count(5) },
  ring_spun: {},
  ring_skip: {},
  card_nick_typed: {},
  signin_click: { method: oneOf("google", "code") },
  guest_start_click: { from: oneOf("hero", "card") },
} satisfies Record<string, Record<string, Check>>;

export type EventName = keyof typeof EVENTS;
export type EventProps = Record<string, string | number | boolean>;

/** Written by the server where it already knows (spec A3); /api/events refuses them. */
export const SERVER_EVENTS: readonly EventName[] = ["signup_done", "chapter_open", "chapter_done", "home_set"];

export function isEventName(v: unknown): v is EventName {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(EVENTS, v);
}

/** The event's allowed props, checked; everything else is dropped. Null for an unknown event. */
export function cleanEvent(name: unknown, props: unknown): { name: EventName; props: EventProps } | null {
  if (!isEventName(name)) return null;
  const allowed: Record<string, Check> = EVENTS[name];
  const out: EventProps = {};
  if (props && typeof props === "object" && !Array.isArray(props)) {
    for (const [k, check] of Object.entries(allowed)) {
      const v = (props as Record<string, unknown>)[k];
      if (check(v)) out[k] = v as string | number | boolean;
    }
  }
  return { name, props: out };
}

/** Where a session_ping comes from, by path; null where minutes are not counted. */
export function areaOf(pathname: string): "life" | "practice" | "courses" | null {
  if (pathname === "/life" || pathname.startsWith("/life/")) return pathname.startsWith("/life/start") ? null : "life";
  if (pathname === "/practice") return "practice";
  if (pathname === "/map" || pathname.startsWith("/line/")) return "courses";
  return null;
}
