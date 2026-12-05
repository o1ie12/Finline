/**
 * The pilot report's math (組隊 Phase 2). Pure: scripts/pilot-report.ts reads
 * the rows and writes the files; everything that is counted or averaged is
 * here, and tests/pilotReport.test.ts checks it.
 *
 * Nothing here knows a student's name, school, code or contacts: rows are
 * keyed by student id, and the cohort comes from the owner's own CSV.
 */

// --- input ----------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface CohortRow {
  studentId: string;
  cohort: string;
}

/** `student_id,cohort` lines; a header line is allowed. Throws on a bad line. */
export function parseCohorts(csv: string): CohortRow[] {
  const out = new Map<string, string>();
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  lines.forEach((line, i) => {
    const [id, cohort, ...rest] = line.split(",").map((x) => x.trim());
    if (i === 0 && id?.toLowerCase() === "student_id") return;
    if (!id || !UUID.test(id) || !cohort || rest.length) throw new Error(`cohorts line ${i + 1} is not "student_id,cohort": ${line.slice(0, 60)}`);
    const prev = out.get(id.toLowerCase());
    if (prev !== undefined && prev !== cohort) throw new Error(`student ${id} is in two cohorts (${prev}, ${cohort})`);
    out.set(id.toLowerCase(), cohort);
  });
  return [...out].map(([studentId, cohort]) => ({ studentId, cohort }));
}

export interface ReportArgs {
  cohorts: string;
  from: string;
  to: string;
  group?: string;
  out: string;
}

export function parseArgs(argv: readonly string[]): ReportArgs {
  const get = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const cohorts = get("--cohorts");
  const from = get("--from");
  const to = get("--to");
  if (!cohorts || !from || !to) throw new Error("usage: npm run pilot:report -- --cohorts <csv> --from <YYYY-MM-DD> --to <YYYY-MM-DD> [--group <組隊碼>] [--out <folder>]");
  if (!DATE.test(from) || !DATE.test(to) || from > to) throw new Error("--from and --to are dates (YYYY-MM-DD), from ≤ to");
  return { cohorts, from, to, group: get("--group"), out: get("--out") ?? "pilot-reports" };
}

// --- calendar (Asia/Taipei dates, as the ledger stores them) ------------------------

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday of a date's week. */
export function mondayOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((d + 6) % 7));
}

/** The Asia/Taipei date of an instant. */
export function taipeiDateOf(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** Every Monday whose week overlaps [from, to]. */
export function weeksBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let w = mondayOf(from); w <= to; w = addDays(w, 7)) out.push(w);
  return out;
}

export function inWeek(day: string, week: string): boolean {
  return day >= week && day <= addDays(week, 6);
}

/**
 * Came back within 7 days: active in this week, and active again within 7
 * days after the last active day of this week (which may be next week).
 * Null when the student was not active this week.
 */
export function cameBack(activeDays: readonly string[], week: string): boolean | null {
  const days = [...new Set(activeDays)].sort();
  const here = days.filter((d) => inWeek(d, week));
  if (!here.length) return null;
  const last = here[here.length - 1];
  const limit = addDays(last, 7);
  return days.some((d) => d > last && d <= limit);
}

// --- small statistics -----------------------------------------------------------------

export function median(xs: readonly number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function mean(xs: readonly number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function rate(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

// --- learning gain ---------------------------------------------------------------------

export interface TestRow {
  student_id: string;
  line_slug: string;
  phase: "pre" | "post";
  score: number;
  total: number;
  bank_version: number;
  context: string | null;
  created_at: string;
}

export interface GainPair {
  studentId: string;
  lineSlug: string;
  context: "course" | "life";
  bankVersion: number;
  /** Shares right, 0..1. */
  pre: number;
  post: number;
  /** post − pre, in percentage points. */
  gain: number;
  postDay: string;
}

/**
 * Matched pre/post pairs: the same student, line, bank version and context;
 * the first pre, and the first post after it. 練習 never counts, and a row
 * without a total is left out.
 */
export function gainPairs(rows: readonly TestRow[]): GainPair[] {
  const groups = new Map<string, TestRow[]>();
  for (const r of rows) {
    const context = r.context ?? "course";
    if ((context !== "course" && context !== "life") || r.total <= 0) continue;
    const key = `${r.student_id}|${r.line_slug}|${r.bank_version}|${context}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(r);
  }
  const out: GainPair[] = [];
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const pre = sorted.find((r) => r.phase === "pre");
    if (!pre) continue;
    const post = sorted.find((r) => r.phase === "post" && r.created_at > pre.created_at);
    if (!post) continue;
    const a = pre.score / pre.total;
    const b = post.score / post.total;
    out.push({
      studentId: pre.student_id,
      lineSlug: pre.line_slug,
      context: (pre.context ?? "course") as "course" | "life",
      bankVersion: pre.bank_version,
      pre: a,
      post: b,
      gain: Math.round((b - a) * 1000) / 10,
      postDay: taipeiDateOf(post.created_at),
    });
  }
  return out;
}

// --- the tables ---------------------------------------------------------------------------

export interface EventRow {
  student_id: string;
  kind: "station_clear" | "milestone" | "reset";
  week_start: string;
  counts: boolean;
}

export interface AttemptRow {
  student_id: string;
  total: number;
  elapsed_ms: number | null;
  created_at: string;
}

export interface FirstAnswerRow {
  student_id: string;
  correct: boolean;
  answered_at: string;
}

export interface ActivityRow {
  student_id: string;
  day: string;
}

export interface ReportInput {
  cohorts: readonly CohortRow[];
  weeks: readonly string[];
  activity: readonly ActivityRow[];
  events: readonly EventRow[];
  tests: readonly TestRow[];
  attempts: readonly AttemptRow[];
  firstAnswers: readonly FirstAnswerRow[];
  /** How each student joined their group (Phase 3), if they did. */
  via: ReadonlyMap<string, string>;
}

export interface StudentWeek {
  cohort: string;
  student_id: string;
  week: string;
  active_days: number;
  came_back_7d: boolean | null;
  clears_counted: number;
  clears_total: number;
  badges: number;
  gain_course_pp: number | null;
  gain_course_n: number;
  gain_life_pp: number | null;
  gain_life_n: number;
  median_ms_per_step: number | null;
  first_try_wrong_rate: number | null;
  first_answers_n: number;
  via: string;
}

export interface CohortWeek {
  cohort: string;
  week: string;
  students: number;
  active_students: number;
  came_back_rate: number | null;
  active_days_mean: number | null;
  clears_counted: number;
  clears_total: number;
  badges: number;
  gain_course_pp: number | null;
  gain_course_n: number;
  gain_life_pp: number | null;
  gain_life_n: number;
  median_ms_per_step: number | null;
  first_try_wrong_rate: number | null;
  first_answers_n: number;
}

const round = (x: number | null, places = 1) => (x === null ? null : Math.round(x * 10 ** places) / 10 ** places);

function by<T extends { student_id: string }>(rows: readonly T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) (m.get(r.student_id) ?? m.set(r.student_id, []).get(r.student_id)!).push(r);
  return m;
}

/** One row per student per week. "all" is the whole period. */
export function studentWeeks(input: ReportInput): StudentWeek[] {
  const activity = by(input.activity);
  const events = by(input.events);
  const attempts = by(input.attempts);
  const answers = by(input.firstAnswers);
  const pairs = gainPairs(input.tests);
  const out: StudentWeek[] = [];
  const first = input.weeks[0];
  const lastDay = addDays(input.weeks[input.weeks.length - 1], 6);
  for (const { studentId, cohort } of input.cohorts) {
    const days = (activity.get(studentId) ?? []).map((a) => a.day);
    for (const week of [...input.weeks, "all"]) {
      const inW = (day: string) => (week === "all" ? day >= first && day <= lastDay : inWeek(day, week));
      const ev = (events.get(studentId) ?? []).filter((e) => inW(e.week_start));
      const clears = ev.filter((e) => e.kind === "station_clear");
      const mine = pairs.filter((p) => p.studentId === studentId && inW(p.postDay));
      const course = mine.filter((p) => p.context === "course").map((p) => p.gain);
      const life = mine.filter((p) => p.context === "life").map((p) => p.gain);
      const perStep = (attempts.get(studentId) ?? [])
        .filter((a) => a.elapsed_ms !== null && a.total > 0 && inW(taipeiDateOf(a.created_at)))
        .map((a) => a.elapsed_ms! / a.total);
      const fa = (answers.get(studentId) ?? []).filter((a) => inW(taipeiDateOf(a.answered_at)));
      const activeHere = [...new Set(days.filter(inW))];
      out.push({
        cohort,
        student_id: studentId,
        week,
        active_days: activeHere.length,
        came_back_7d: week === "all" ? null : cameBack(days, week),
        clears_counted: clears.filter((e) => e.counts).length,
        clears_total: clears.length,
        badges: ev.filter((e) => e.kind === "milestone").length,
        gain_course_pp: round(mean(course)),
        gain_course_n: course.length,
        gain_life_pp: round(mean(life)),
        gain_life_n: life.length,
        median_ms_per_step: round(median(perStep), 0),
        first_try_wrong_rate: round(rate(fa.filter((a) => !a.correct).length, fa.length), 3),
        first_answers_n: fa.length,
        via: input.via.get(studentId) ?? "",
      });
    }
  }
  return out;
}

/** Totals by cohort and week, from the same rows (pairs and steps pooled, not averaged twice). */
export function cohortWeeks(input: ReportInput, rows: readonly StudentWeek[]): CohortWeek[] {
  const cohortOf = new Map(input.cohorts.map((c) => [c.studentId, c.cohort]));
  const pairs = gainPairs(input.tests);
  const out: CohortWeek[] = [];
  const cohorts = [...new Set(input.cohorts.map((c) => c.cohort))].sort();
  const first = input.weeks[0];
  const lastDay = addDays(input.weeks[input.weeks.length - 1], 6);
  for (const cohort of cohorts) {
    for (const week of [...input.weeks, "all"]) {
      const inW = (day: string) => (week === "all" ? day >= first && day <= lastDay : inWeek(day, week));
      const here = rows.filter((r) => r.cohort === cohort && r.week === week);
      const active = here.filter((r) => r.active_days > 0);
      const back = active.filter((r) => r.came_back_7d === true).length;
      const mine = pairs.filter((p) => cohortOf.get(p.studentId) === cohort && inW(p.postDay));
      const course = mine.filter((p) => p.context === "course").map((p) => p.gain);
      const life = mine.filter((p) => p.context === "life").map((p) => p.gain);
      const perStep = input.attempts
        .filter((a) => cohortOf.get(a.student_id) === cohort && a.elapsed_ms !== null && a.total > 0 && inW(taipeiDateOf(a.created_at)))
        .map((a) => a.elapsed_ms! / a.total);
      const fa = input.firstAnswers.filter((a) => cohortOf.get(a.student_id) === cohort && inW(taipeiDateOf(a.answered_at)));
      out.push({
        cohort,
        week,
        students: here.length,
        active_students: active.length,
        came_back_rate: week === "all" ? null : round(rate(back, active.length), 3),
        active_days_mean: round(mean(active.map((r) => r.active_days))),
        clears_counted: here.reduce((s, r) => s + r.clears_counted, 0),
        clears_total: here.reduce((s, r) => s + r.clears_total, 0),
        badges: here.reduce((s, r) => s + r.badges, 0),
        gain_course_pp: round(mean(course)),
        gain_course_n: course.length,
        gain_life_pp: round(mean(life)),
        gain_life_n: life.length,
        median_ms_per_step: round(median(perStep), 0),
        first_try_wrong_rate: round(rate(fa.filter((a) => !a.correct).length, fa.length), 3),
        first_answers_n: fa.length,
      });
    }
  }
  return out;
}

export function toCsv<T extends object>(rows: readonly T[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]) as (keyof T)[];
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
