/**
 * 組隊 Phase 2: the private pilot report. Run locally, never deployed:
 *
 *   npm run pilot:report -- --cohorts cohorts.csv --from 2027-01-04 --to 2027-02-07
 *   npm run pilot:report -- --cohorts cohorts.csv --from … --to … --group KPX-482
 *
 * cohorts.csv is "student_id,cohort" (a header line is fine). It reads the
 * database with the service-role key (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * from the environment or .env.local) and writes three files to
 * pilot-reports/ (git-ignored): per student per week, per cohort per week,
 * and a short summary. Delete them when you are done.
 *
 * It never reads the students table: no name, school, grade, access code or
 * contact is selected, and every query names its columns. The math is in
 * lib/pilot/report.ts (tests/pilotReport.test.ts).
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  cohortWeeks,
  parseArgs,
  parseCohorts,
  studentWeeks,
  toCsv,
  weeksBetween,
  type ActivityRow,
  type AttemptRow,
  type EventRow,
  type FirstAnswerRow,
  type TestRow,
} from "../lib/pilot/report";

/** The only columns this script reads, by table. tests/pilotReport.test.ts checks this list. */
export const COLUMNS = {
  daily_activity: "student_id, day",
  score_events: "student_id, kind, week_start, counts",
  line_tests: "student_id, line_slug, phase, score, total, bank_version, context, created_at",
  task_results: "student_id, total, elapsed_ms, created_at",
  task_first_answers: "student_id, correct, answered_at",
  group_members: "student_id, joined_via",
  groups: "id",
} as const;

const PAGE = 1000;
const CHUNK = 100;

/** The few filters this script uses, on a PostgREST query. */
interface Query {
  eq(column: string, value: unknown): Query;
  neq(column: string, value: unknown): Query;
  gte(column: string, value: unknown): Query;
  lte(column: string, value: unknown): Query;
  not(column: string, op: string, value: unknown): Query;
  range(from: number, to: number): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
}

async function all<T>(db: SupabaseClient, table: keyof typeof COLUMNS, ids: string[], filter: (q: Query) => Query): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    for (let from = 0; ; from += PAGE) {
      const base = db.from(table).select(COLUMNS[table]).in("student_id", chunk) as unknown as Query;
      const { data, error } = await filter(base).range(from, from + PAGE - 1);
      if (error) throw new Error(`${table}: ${error.message}`);
      out.push(...((data ?? []) as T[]));
      if (!data || data.length < PAGE) break;
    }
  }
  return out;
}

function loadEnv() {
  const file = path.join(process.cwd(), ".env.local");
  if (!process.env.SUPABASE_URL && existsSync(file)) process.loadEnvFile(file);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (or in .env.local).");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let cohorts = parseCohorts(readFileSync(args.cohorts, "utf8"));
  if (!cohorts.length) throw new Error("the cohorts file lists no student");
  const db = loadEnv();
  const weeks = weeksBetween(args.from, args.to);
  const lastDay = new Date(`${weeks[weeks.length - 1]}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + 6);
  // Came-back looks up to 7 days past the last week.
  const until = new Date(lastDay);
  until.setUTCDate(until.getUTCDate() + 7);
  const fromIso = new Date(`${weeks[0]}T00:00:00+08:00`).toISOString();
  const toIso = new Date(`${lastDay.toISOString().slice(0, 10)}T23:59:59.999+08:00`).toISOString();

  // --group: only the members of one 組隊 (Phase 3), and how they joined.
  const via = new Map<string, string>();
  let groupId: string | null = null;
  if (args.group) {
    const { data, error } = await db.from("groups").select(COLUMNS.groups).eq("join_code", args.group.toUpperCase()).maybeSingle();
    if (error) throw new Error(`groups: ${error.message} (is migration 31 applied?)`);
    if (!data) throw new Error(`no group with the code ${args.group}`);
    groupId = (data as { id: string }).id;
  }
  const ids = cohorts.map((c) => c.studentId);
  try {
    const members = await all<{ student_id: string; joined_via: string | null }>(db, "group_members", ids, (q) => (groupId ? q.eq("group_id", groupId) : q));
    for (const m of members) if (!via.has(m.student_id)) via.set(m.student_id, m.joined_via ?? "");
    if (groupId) {
      const inGroup = new Set(members.map((m) => m.student_id));
      cohorts = cohorts.filter((c) => inGroup.has(c.studentId));
    }
  } catch (e) {
    if (groupId) throw e;
    // No groups yet (migration 31 not applied): the via column stays empty.
  }
  const sid = cohorts.map((c) => c.studentId);

  const [activity, events, tests, attempts, firstAnswers] = await Promise.all([
    all<ActivityRow>(db, "daily_activity", sid, (q) => q.gte("day", weeks[0]).lte("day", until.toISOString().slice(0, 10))),
    all<EventRow>(db, "score_events", sid, (q) => q.gte("week_start", weeks[0]).lte("week_start", weeks[weeks.length - 1]).neq("kind", "reset")),
    // Every pre/post up to the end: a pre from before the period still pairs with a post inside it.
    all<TestRow>(db, "line_tests", sid, (q) => q.lte("created_at", toIso)),
    all<AttemptRow>(db, "task_results", sid, (q) => q.gte("created_at", fromIso).lte("created_at", toIso).not("elapsed_ms", "is", null)),
    all<FirstAnswerRow>(db, "task_first_answers", sid, (q) => q.gte("answered_at", fromIso).lte("answered_at", toIso)),
  ]);

  const input = { cohorts, weeks, activity, events, tests, attempts, firstAnswers, via };
  const perStudent = studentWeeks(input);
  const perCohort = cohortWeeks(input, perStudent);

  const dir = path.resolve(args.out);
  mkdirSync(dir, { recursive: true });
  const stamp = `${args.from}_${args.to}${args.group ? `_${args.group.toUpperCase()}` : ""}`;
  writeFileSync(path.join(dir, `students-${stamp}.csv`), toCsv(perStudent));
  writeFileSync(path.join(dir, `cohorts-${stamp}.csv`), toCsv(perCohort));
  const summary = [
    `# Pilot report ${args.from} to ${args.to}${args.group ? `, group ${args.group.toUpperCase()}` : ""}`,
    "",
    `Students: ${cohorts.length}. Weeks: ${weeks.join(", ")}.`,
    "",
    "| cohort | week | students | active | came back ≤7d | clears counted / total | 徽章 | gain course pp (n) | gain life pp (n) | median ms/step | first-try wrong |",
    "|---|---|---|---|---|---|---|---|---|---|---|",
    ...perCohort.map(
      (r) =>
        `| ${r.cohort} | ${r.week} | ${r.students} | ${r.active_students} | ${r.came_back_rate ?? ""} | ${r.clears_counted} / ${r.clears_total} | ${r.badges} | ${r.gain_course_pp ?? ""} (${r.gain_course_n}) | ${r.gain_life_pp ?? ""} (${r.gain_life_n}) | ${r.median_ms_per_step ?? ""} | ${r.first_try_wrong_rate ?? ""} |`,
    ),
    "",
    "Delete these files when you are done with them: they are about minors.",
    "",
  ].join("\n");
  writeFileSync(path.join(dir, `summary-${stamp}.md`), summary);
  console.log(summary);
  console.log(`Wrote ${dir}/students-${stamp}.csv, cohorts-${stamp}.csv and summary-${stamp}.md.`);
  console.log("Reminder: these files are about minors. Delete them when you are done (rm -r pilot-reports).");
}

if (process.argv[1] && /pilot-report\.ts$/.test(process.argv[1])) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
