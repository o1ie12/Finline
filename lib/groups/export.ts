/**
 * The class group's before/after export (master fix Phase G3). The owner of
 * a 班級 組隊 (the teacher, in class) downloads each member's 前測 and 後測
 * per course as a CSV, under the member's group nickname only: no name,
 * school, grade, id or code. Pure, so the shape is tested
 * (tests/phaseG.test.ts); app/api/groups/[id]/export/route.ts serves it.
 *
 * The same rows the course page compares: the latest 前測 and the latest
 * 後測 on the course's current question bank, course context only (a 人生
 * chapter's three quick questions are not the course test).
 */
import { LINES } from "@/lib/lines";
import { bankVersionOf, prePostBankVersion } from "@/lib/prePostQuestions";
import type { GroupMemberRow, LineTest } from "@/lib/types";

export type ExportTest = Pick<LineTest, "student_id" | "line_slug" | "phase" | "score" | "total" | "bank_version" | "context" | "created_at">;

/** The columns a test row is read with, and nothing else. */
export const EXPORT_TEST_COLUMNS = "student_id, line_slug, phase, score, total, bank_version, context, created_at";

export const EXPORT_HEADER = ["暱稱", "課程", "前測", "後測", "進步（題）"] as const;

/** Said beside the owner's download button and on the class join page. */
export const EXPORT_COPY = {
  button: "下載前測和後測（CSV）",
  owner: "給老師看進步：每個人只用組隊暱稱，沒有名字、學校或代碼。",
  join: "班級組隊的開組人（通常是老師）可以下載每個人前測和後測的分數，只用你的組隊暱稱。",
  empty: "還沒有人做過前測或後測。",
} as const;

export interface ExportRow {
  nickname: string;
  course: string;
  pre: string;
  post: string;
  change: string;
}

const score = (t: ExportTest | null) => (t ? `${t.score}/${t.total}` : "");

/** One row per member per course they have a 前測 or 後測 for; members in join order, courses in catalogue order. */
export function beforeAfterRows(members: readonly Pick<GroupMemberRow, "student_id" | "nickname" | "role" | "left_at">[], tests: readonly ExportTest[]): ExportRow[] {
  const rows: ExportRow[] = [];
  for (const m of members) {
    if (m.role === "removed" || m.left_at !== null) continue;
    for (const line of LINES) {
      const current = prePostBankVersion(line.slug);
      const mine = tests.filter((t) => t.student_id === m.student_id && t.line_slug === line.slug && (t.context ?? "course") !== "life" && bankVersionOf(t) === current);
      const latest = (phase: "pre" | "post") => mine.filter((t) => t.phase === phase).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
      const pre = latest("pre");
      const post = latest("post");
      if (!pre && !post) continue;
      const change = pre && post && pre.total === post.total ? post.score - pre.score : null;
      rows.push({ nickname: m.nickname, course: line.name, pre: score(pre), post: score(post), change: change === null ? "" : change > 0 ? `+${change}` : String(change) });
    }
  }
  return rows;
}

const cell = (v: string) => {
  // A spreadsheet runs a cell that starts with = + - @ as a formula. A
  // change like +2 or -1 is a plain number; anything else that starts so
  // is made text.
  const safe = /^[=+\-@]/.test(v) && !/^[+-]\d+$/.test(v) ? `'${v}` : v;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** The CSV text, with a BOM so Excel opens the Chinese as UTF-8. */
export function toExportCsv(rows: readonly ExportRow[]): string {
  const lines = [EXPORT_HEADER.join(","), ...rows.map((r) => [r.nickname, r.course, r.pre, r.post, r.change].map(cell).join(","))];
  return `﻿${lines.join("\r\n")}\r\n`;
}
