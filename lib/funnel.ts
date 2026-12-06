/**
 * The landing test's funnel (user-flow spec, Phase A4). Pure, tested
 * (tests/funnel.test.ts); scripts/funnel-report.ts reads the rows.
 *
 * A person is one anon id, joined to a student by their signup_done row
 * (which carries both). Their variant is the first one any of their events
 * carries; people never in the test are "none". Each step counts the people
 * in a variant who did it at least once in the range.
 */
import { taipeiDay } from "./streak";

export interface FunnelEvent {
  anon_id: string;
  student_id: string | null;
  name: string;
  props: Record<string, unknown>;
  variant: string | null;
  created_at: string;
}

export const STEPS = [
  ["landing_views", "landing_view"],
  ["hero_clicks", "hero_click"],
  ["game_done", "game_done"],
  ["life_start_done", "life_start_done"],
  ["first_choice", "first_choice"],
  ["guest_wall", "guest_wall"],
  ["signup_done", "signup_done"],
  ["first_chapter_done", "chapter_done"],
] as const;

export type Group = "game" | "life" | "none";
export const GROUPS: readonly Group[] = ["game", "life", "none"];

export interface FunnelRow {
  variant: Group;
  people: number;
  landing_views: number;
  hero_clicks: number;
  /** Version game only; null for the others. */
  game_done: number | null;
  life_start_done: number;
  first_choice: number;
  guest_wall: number;
  signup_done: number;
  first_chapter_done: number;
  came_back: number;
  median_minutes_life: number | null;
  median_minutes_practice: number | null;
  median_minutes_courses: number | null;
}

/** Events in [from, to], Taipei dates, inclusive. */
export function inRange(events: readonly FunnelEvent[], from: string, to: string): FunnelEvent[] {
  return events.filter((e) => {
    const d = taipeiDay(new Date(e.created_at));
    return d >= from && d <= to;
  });
}

export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Who did each event: the anon id, or the anon id the student signed up with. */
export function personOf(events: readonly FunnelEvent[]): (e: FunnelEvent) => string {
  const anonOfStudent = new Map<string, string>();
  for (const e of events) if (e.name === "signup_done" && e.student_id && !anonOfStudent.has(e.student_id)) anonOfStudent.set(e.student_id, e.anon_id);
  return (e) => (e.student_id ? (anonOfStudent.get(e.student_id) ?? `student:${e.student_id}`) : e.anon_id);
}

export function funnel(events: readonly FunnelEvent[]): FunnelRow[] {
  const who = personOf(events);
  const sorted = [...events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const variant = new Map<string, Group>();
  const did = new Map<string, Set<string>>();
  const days = new Map<string, Set<string>>();
  const pings = new Map<string, Record<string, number>>();
  for (const e of sorted) {
    const p = who(e);
    if (!variant.has(p) || (variant.get(p) === "none" && (e.variant === "game" || e.variant === "life"))) variant.set(p, e.variant === "game" || e.variant === "life" ? e.variant : "none");
    (did.get(p) ?? did.set(p, new Set()).get(p)!).add(e.name);
    (days.get(p) ?? days.set(p, new Set()).get(p)!).add(taipeiDay(new Date(e.created_at)));
    if (e.name === "session_ping" && typeof e.props.area === "string") {
      const r = pings.get(p) ?? pings.set(p, {}).get(p)!;
      r[e.props.area] = (r[e.props.area] ?? 0) + 1;
    }
  }
  return GROUPS.map((g) => {
    const people = [...variant].filter(([, v]) => v === g).map(([p]) => p);
    const n = (name: string) => people.filter((p) => did.get(p)!.has(name)).length;
    const minutes = (area: string) => median(people.map((p) => pings.get(p)?.[area] ?? 0).filter((m) => m > 0));
    const row: FunnelRow = {
      variant: g,
      people: people.length,
      landing_views: 0,
      hero_clicks: 0,
      game_done: null,
      life_start_done: 0,
      first_choice: 0,
      guest_wall: 0,
      signup_done: 0,
      first_chapter_done: 0,
      came_back: people.filter((p) => days.get(p)!.size > 1).length,
      median_minutes_life: minutes("life"),
      median_minutes_practice: minutes("practice"),
      median_minutes_courses: minutes("courses"),
    };
    for (const [col, name] of STEPS) {
      if (col === "game_done") row.game_done = g === "game" ? n(name) : null;
      else row[col] = n(name);
    }
    return row;
  });
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export function parseFunnelArgs(argv: readonly string[]): { from: string; to: string; out: string } {
  const get = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const from = get("--from");
  const to = get("--to");
  if (!from || !to || !DATE.test(from) || !DATE.test(to) || from > to) throw new Error("usage: npm run funnel:report -- --from <YYYY-MM-DD> --to <YYYY-MM-DD> [--out <folder>]");
  return { from, to, out: get("--out") ?? "funnel-reports" };
}
