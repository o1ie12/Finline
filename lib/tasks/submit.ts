import "server-only";

/**
 * Submitting a station or library task (03 §4). The server scores it from
 * the content; the browser sends answers only. A station counts as done
 * when the task passes, or on the second attempt (students are never locked
 * out), or on the first submit of an all-reflection task; only then is
 * module_progress written, through the same rules as POST /api/progress.
 *
 * 組隊 (migration 30): the row also keeps whether it passed, whether every
 * scored step was right the first time, and how long the page was open.
 * A station clear goes to the ledger only when all the rules in
 * lib/ledger/rules.ts `clearRefusal` hold; a guest submit never does.
 */

import {
  addPoints,
  bumpDailyActivity,
  countTaskAttempts,
  getFirstAnswers,
  getProgress,
  insertTaskResult,
  updateStudentProfile,
  upsertModuleProgress,
} from "@/lib/db";
import { recordCompletionIfDone } from "@/lib/lineCompletion";
import { STATION_POINTS } from "@/lib/points";
import { readProfile } from "@/lib/studentProfile";
import { runNow, startTimer, type Defer, type Timer } from "@/lib/serverTiming";
import { taipeiDay } from "@/lib/streak";
import { partOf } from "@/lib/lifeGame/chapters";
import { cleanFirstTry, clearRefusal } from "@/lib/ledger/rules";
import { elapsedSince, noteStationClear } from "@/lib/ledger/server";
import type { Student } from "@/lib/types";
import { findTaskSet } from "./registry";
import { profilePatchForTask } from "./profileWrites";
import { sanitizeAnswers, sanitizeHook } from "./sanitize";
import { GUEST, isOpenLesson } from "./check";
import { answerKey, publicTask, type AnswerKey } from "./publicLesson";
import { prepareLesson } from "./prepare";
import { revealWithReadiness } from "@/lib/lifeGame/readinessReveal";
import { pickRevealWithSource } from "./reveal";
import { scoreTask, type TaskScore } from "./scoring";
import { separateWrites } from "./writes";
import type { Confidence, TaskResult } from "./types";

export interface SubmitOutcome {
  /** The resolved answers for the model-answer screens (05 A2): sent only now. */
  answerKey: AnswerKey;
  result: TaskResult;
  score: TaskScore;
  passed: boolean;
  stationDone: boolean;
  reveal: string;
  attempt: number;
}

export type SubmitError = "unknown_task" | "terminal_task";

export async function submitTask(
  student: Student,
  body: { taskSetId: string; answers: unknown; hookAnswer: unknown; carried?: unknown; confidence?: unknown; guest?: unknown; openToken?: unknown; life?: unknown },
  // 10 PERF-1: the route passes Next's after() and its timer.
  defer: Defer = runNow,
  t: Timer = startTimer(),
): Promise<SubmitOutcome | { error: SubmitError }> {
  const found = findTaskSet(body.taskSetId);
  if (!found) return { error: "unknown_task" };
  if (found.lesson.placement === "terminal") return { error: "terminal_task" };
  const { line, lesson, task } = found;

  const profile = readProfile(student.profile);
  const goal = profile.goal ? { amount: profile.goal.amount, months: profile.goal.months } : null;
  // Rebuilt from the content's step shapes: nothing else is scored or stored.
  const answers = sanitizeAnswers(task, body.answers);
  const hookAnswer = sanitizeHook(lesson.hook.options, body.hookAnswer);
  // Reads first, all at once; then the writes, all at once (05 A8.5: every
  // round trip to the database is ~100–200 ms, so they must not queue).
  const picked = pickRevealWithSource(lesson.reveal, hookAnswer, answers);
  const claimsGuest = body.guest === true;
  const isStation = lesson.placement === "station" && lesson.stationId !== null;
  const [priorAttempts, revealText, prior, firstAnswers] = await Promise.all([
    t.time("attempts", countTaskAttempts(student.id, task.id)),
    t.time("reveal", revealWithReadiness(student, picked.text, line.slug)),
    t.time("progress", getProgress(student.id)),
    isStation && !claimsGuest ? getFirstAnswers(student.id, task.id).catch(() => new Map<string, boolean>()) : Promise.resolve(new Map<string, boolean>()),
  ]);
  const attempt = priorAttempts + 1;
  // 06 G1 redo: step ids carried from the previous attempt (known steps only).
  const stepIds = new Set(task.steps.map((s) => s.id));
  const carried = new Set(Array.isArray(body.carried) ? body.carried.filter((x): x is string => typeof x === "string" && stepIds.has(x)) : []);
  // 2026-11-13: a module played before sign-up was shuffled and drawn for the
  // visitor key (lib/tasks/check.ts), so it is scored against that same draw.
  const asGuest = claimsGuest && isOpenLesson(line.slug, lesson);
  const draw = asGuest ? { studentId: GUEST, attempt: 1 } : { studentId: student.id, attempt };
  const score = asGuest ? scoreTask(task, answers, { goal, ...draw }) : scoreTask(task, answers, { goal, ...draw, carried });
  // 2026-11-13: 我有把握 / 我是猜的, kept only for this task's own steps.
  const said = body.confidence && typeof body.confidence === "object" ? (body.confidence as Record<string, unknown>) : {};
  const confidence = Object.fromEntries([...stepIds].flatMap((id) => (said[id] === "sure" || said[id] === "guess" ? [[id, said[id]]] : []))) as Record<string, Confidence>;
  // 06 G9 item 11: a bias is named only when the student's answers point to
  // it. The default reveal on a pass becomes a neutral takeaway ("").
  const reveal = picked.source === "default" && score.passed ? "" : (revealText ?? "");
  // 組隊: right the first time on every scored step; the time on the page.
  const scoredSteps = task.steps.flatMap((st, i) => (score.details[i]?.scored ? [{ stepId: st.id, credit: score.details[i].credit }] : []));
  const clean = !claimsGuest && attempt === 1 && cleanFirstTry(scoredSteps, firstAnswers);
  const now = new Date();
  const elapsedMs = claimsGuest ? null : elapsedSince(body.openToken, student.id, task.id, now.getTime());
  // 人生: a chapter's station (?life=<key>) is stored as played in the life.
  const lifePart = typeof body.life === "string" ? partOf(body.life) : undefined;
  const context = lifePart && lifePart.slug === line.slug && lifePart.station === lesson.stationId ? ("life" as const) : undefined;

  // 06 F3.3: a write step's text goes to the student's own profile only.
  const split = separateWrites(task, answers, score.steps, profile.writes);
  const result: TaskResult = {
    kind: task.kind,
    taskSetId: task.id,
    score: score.score,
    total: score.total,
    steps: split.steps,
    hookAnswer,
    revealShown: reveal,
    provenance: { goal: goal !== null },
    attempt,
    shown: publicTask(task, { taskSetId: task.id, ...draw }).shown,
    ...(Object.keys(confidence).length ? { confidence } : {}),
  };
  // 10 PERF-1: only the attempt row is awaited (the redo counts attempts);
  // progress, completion, points, streak and profile go after the response.
  const later: (() => Promise<unknown>)[] = [];
  const inserted = insertTaskResult({
    student_id: student.id,
    line_slug: line.slug,
    station_id: lesson.stationId,
    task_set_id: task.id,
    kind: task.kind,
    score: score.score,
    total: score.total,
    attempt,
    result,
    passed: score.passed,
    clean_first_try: clean,
    elapsed_ms: elapsedMs,
    ...(context ? { context } : {}),
  });
  const writes: Promise<unknown>[] = [inserted];

  const patch = profilePatchForTask(task.kind, answers, task);
  if (split.writes) patch.writes = split.writes;
  if (Object.keys(patch).length) later.push(() => updateStudentProfile(student.id, patch));

  let stationDone = false;
  if (lesson.placement === "station" && lesson.stationId !== null && (score.passed || attempt >= 2)) {
    const already = prior.some((p) => p.module_number === lesson.stationId && p.completed_at);
    // An earned result is never overwritten (old quiz scores keep their meaning).
    if (!already) {
      const pct = score.total === 0 ? 100 : Math.round((score.score / score.total) * 100);
      // Line completion reads the progress row, so it waits for it.
      const stationId = lesson.stationId;
      later.push(
        () => upsertModuleProgress(student.id, stationId, pct, 100).then(() => recordCompletionIfDone(student, line.slug)),
        () => addPoints(student.id, STATION_POINTS),
        () => bumpDailyActivity(student.id, taipeiDay(new Date())),
      );
    }
    stationDone = true;
  }
  await t.time("write_attempt", Promise.all(writes));
  // The row's attempt, in case a submit at the same moment took this number.
  const stored = await inserted;
  const refusal = clearRefusal({
    signedIn: true,
    guest: claimsGuest,
    placement: lesson.placement,
    stationId: lesson.stationId,
    total: score.total,
    passed: score.passed,
    cleanFirstTry: clean,
    attempt: stored.attempt,
    elapsedMs,
    scoredSteps: scoredSteps.length,
  });
  if (refusal === null && lesson.stationId !== null) {
    const stationId = lesson.stationId;
    later.push(() => noteStationClear(student.id, stationId, now));
  }
  if (later.length) defer(() => Promise.all(later.map((w) => w())));
  // The key carries the prepared after-tip (e.g. 投資線's real six months).
  const key = answerKey(prepareLesson(lesson).task, goal);
  return { answerKey: key, result, score, passed: score.passed, stationDone, reveal, attempt };
}
