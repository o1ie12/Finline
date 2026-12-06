/**
 * The 人生 home's birthday line (2026-12-06): one station per birthday, drawn
 * like a metro line. Pure, so the home and the tests read the same stations.
 *
 *   start:  the age the first recorded year began, with the net worth then
 *   past:   each birthday in story.recaps, with that year's change
 *   now:    the current age (bigger, ringed in the next line's colour)
 *   future: dashed stops up to 22 (in adult life, the next two)
 *
 * A change is shown with its sign in plain ink: never red or green, so a
 * year at university on a student loan doesn't read as a failure.
 */
import type { LifeView, YearView } from "./lifeView";

export type StationKind = "start" | "past" | "now" | "future";

export interface Station {
  age: number;
  kind: StationKind;
  /** Under the station: the net worth at the start, or the year's change with its sign; null for none. */
  figure: string | null;
  /** The birthday's year, when there is one to open (最好的決定, 最想重來的). */
  year: YearView | null;
}

/** 85934 → 「+85,934」, −50000 → 「−50,000」 (a real minus sign), 0 → 「0」. */
export function signed(n: number): string {
  const abs = Math.abs(Math.round(n)).toLocaleString("en-US");
  return n > 0 ? `+${abs}` : n < 0 ? `−${abs}` : abs;
}

/** Where the line stops ahead: 22 before working life, two birthdays on after it. */
const LAST_SCHOOL_AGE = 22;

export function birthdayStations(v: Pick<LifeView, "stage" | "ageYears" | "years">, opts: { future?: boolean } = {}): Station[] {
  const future = opts.future ?? true;
  const adult = v.stage === "adult";
  const years = adult ? v.years.slice(-4) : v.years;
  const out: Station[] = [];
  if (years.length > 0 && !adult) {
    const first = years[0];
    out.push({ age: first.age - 1, kind: "start", figure: Math.round(first.netWorthStart).toLocaleString("en-US"), year: null });
  }
  for (const y of years) out.push({ age: y.age, kind: "past", figure: signed(y.change), year: y });
  const last = out[out.length - 1];
  if (last && last.kind === "past" && last.age === v.ageYears) last.kind = "now";
  else out.push({ age: v.ageYears, kind: "now", figure: null, year: null });
  if (future) {
    const until = adult ? v.ageYears + 2 : Math.max(LAST_SCHOOL_AGE, v.ageYears);
    for (let a = v.ageYears + 1; a <= until; a++) out.push({ age: a, kind: "future", figure: null, year: null });
  }
  return out;
}

/** The narrowest a station may be, in px: one with a figure (「+115,716」), one without (a 44px target). */
export const STOP_MIN = { figure: 58, plain: 44 } as const;
export const stopWidth = (st: Station) => (st.figure ? STOP_MIN.figure : STOP_MIN.plain);

/**
 * The stations that fit in `width` px, for a line with little room: the
 * years ahead go first, then the oldest years. The current age always stays.
 */
export function fitStations(stations: Station[], width: number): Station[] {
  const need = (xs: Station[]) => xs.reduce((n, x) => n + stopWidth(x), 0);
  if (need(stations) <= width) return stations;
  const behind = stations.filter((x) => x.kind !== "future");
  const ahead = stations.filter((x) => x.kind === "future");
  const kept = [...behind];
  while (kept.length > 1 && need(kept) > width) kept.shift();
  const out = [...kept];
  for (const f of ahead) {
    if (need([...out, f]) > width) break;
    out.push(f);
  }
  return out;
}
