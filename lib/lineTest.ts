import "server-only";

/**
 * A course's pre or post test on the server (app/api/line-test).
 *
 * D4 (master fix Phase D): the answers and why leave the server only after a
 * post. A pre gets nothing back about itself, not even its score. A pre is
 * refused once the student has a post on the same bank: it would be taken
 * knowing the answers. The reply is built here so tests can read exactly
 * what the browser gets.
 */
import { createLineTest, getLineTests } from "@/lib/db";
import { isLineSlug } from "@/lib/lines";
import { comparablePrePost, getPrePostQuestions, prePostBankVersion, scoreAnswers } from "@/lib/prePostQuestions";
import type { Student } from "@/lib/types";

export type LineTestReply = { status: number; json: Record<string, unknown> };

export async function submitLineTest(student: Student | null, body: unknown): Promise<LineTestReply> {
  const b = (body ?? {}) as Record<string, unknown>;
  const lineSlug = b.line_slug;
  const phase = b.phase;
  if (!isLineSlug(lineSlug)) return { status: 400, json: { error: "invalid_line" } };
  if (phase !== "pre" && phase !== "post") return { status: 400, json: { error: "invalid_phase" } };

  // 2026-12: the server scores the answers; a score from the browser is ignored.
  const questions = getPrePostQuestions(lineSlug);
  const scored = scoreAnswers(questions, b.answers);
  if (!scored) return { status: 400, json: { error: "invalid_answers" } };
  const { score, total } = scored;
  const results = () => questions.map((q) => ({ id: q.id, answer: q.answer, explain: q.explain }));

  if (!student) {
    // Nothing is saved without an account. After a post the answers still
    // come back, so the page can show them; a pre gets nothing.
    if (phase === "post") return { status: 200, json: { saved: false, score, total, before: null, results: results() } };
    return { status: 401, json: { error: "no_session" } };
  }

  if (phase === "pre") {
    const { post } = await getLineTests(student.id, lineSlug);
    if (post) return { status: 409, json: { error: "post_taken" } };
  }

  const bank = prePostBankVersion(lineSlug);
  const row = await createLineTest({ student_id: student.id, line_slug: lineSlug, phase, score, total, bank_version: bank });
  if (phase === "pre") return { status: 200, json: { test_id: row.id, saved: true } };

  const { pre } = await getLineTests(student.id, lineSlug);
  // Only ever compared on the same bank (getLineTests keeps to the current
  // version) and the same number of questions.
  const before = pre && comparablePrePost(pre, { bank_version: bank, total }) ? pre.score : null;
  return {
    status: 200,
    json: { test_id: row.id, saved: true, score, total, before, delta: before === null ? null : score - before, results: results() },
  };
}
