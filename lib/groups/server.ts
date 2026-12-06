import "server-only";

/**
 * 組隊 on the server (Phase 3). The routes use the service-role client, so
 * every one of them checks membership here, through requireGroupMember,
 * and answers 404 to anyone else: a group a student is not in does not
 * exist for them. Responses are built only by the view functions below,
 * which carry nicknames, never a student's id, name or anything else.
 */

import { randomInt } from "node:crypto";
import {
  GroupsUnavailableError,
  archiveGroupRow,
  countGroupMembers,
  createGroupRow,
  getGroupByCode,
  getGroupById,
  getGroupMemberRow,
  joinGroupRow,
  lineTestsForStudents,
  listGroupMembers,
  listMyGroups,
  reportGroupRow,
  reportedGroupIds,
  setGroupBoard,
  setGroupCode,
  updateGroupMember,
  weekLedger,
} from "@/lib/db";
import { countedMembers, weekStartsAt, weeklyCard, type CardMember } from "./card";
import { beforeAfterRows, toExportCsv } from "./export";
import { badgeById, taipeiWeekStart } from "@/lib/ledger/rules";
import { GROUP_CODE_MISSES_PER_IP, GROUP_JOINS_PER_IP, hit, isLimited } from "@/lib/rateLimit";
import type { GroupMemberRow, GroupRow, Student } from "@/lib/types";
import {
  freeNickname,
  generateJoinCode,
  isGroupKind,
  groupNameFor,
  GROUP_NAME_COPY,
  listItemOf,
  previewOf,
  viewOfGroup,
  type CreateRefusal,
  type GroupBoard,
  type GroupListItem,
  type GroupView,
  type JoinOutcome,
  type JoinPreview,
  type JoinVia,
} from "./rules";

export { GroupsUnavailableError };

const rand = (n: number) => randomInt(n);

export interface Membership {
  group: GroupRow;
  member: GroupMemberRow;
  members: GroupMemberRow[];
  /** Phase F3: this member reported the group; its name is hidden for them. */
  reported: boolean;
  /** Phase H: this week's board, when the owner turned it on. */
  board: GroupBoard | null;
}

/**
 * The one membership check every group route goes through. Null (the
 * route answers 404) when there is no student, no such group, the group is
 * archived, or the student is not a current member.
 */
export async function requireGroupMember(student: Student | null, groupId: string): Promise<Membership | null> {
  if (!student) return null;
  const group = await getGroupById(groupId);
  if (!group || group.archived_at !== null) return null;
  const members = await listGroupMembers(group.id);
  const member = members.find((m) => m.student_id === student.id);
  if (!member) return null;
  return { group, member, members, reported: (await reportedGroupIds(student.id)).has(group.id), board: group.board_enabled ? await boardOf(group, members) : null };
}

/** This week's board for a group (Phase H): the weekly card's rules on the ledger's week. */
export async function boardOf(group: GroupRow, members: readonly GroupMemberRow[], now: Date = new Date()): Promise<GroupBoard> {
  const week = taipeiWeekStart(now);
  const start = weekStartsAt(week);
  const end = new Date(start.getTime() + 7 * 86400_000);
  const { clears, badges } = await weekLedger(members.map((m) => m.student_id), week, start, end);
  const rows: CardMember[] = members.map((m) => ({ nickname: m.nickname, role: m.role, joined_at: m.joined_at, left_at: m.left_at, board_opt_out: m.board_opt_out, clears: clears.get(m.student_id) ?? 0, badges: badges.get(m.student_id) ?? [] }));
  const card = weeklyCard({ name: group.name, kind: group.kind, week, members: rows });
  return { weekLabel: card.weekLabel, goal: card.goal, counted: countedMembers(rows, week).length, ranking: card.ranking?.map((r) => ({ ...r, badges: r.badges.map((b) => badgeById(b)?.label ?? b) })) ?? null, others: card.others };
}

/** Phase F3: this student reported the group (its name stays hidden for them). */
export async function reportedBy(student: Student | null, groupId: string): Promise<boolean> {
  return !!student && (await reportedGroupIds(student.id)).has(groupId);
}

/** The owner removed this student from the group: the join page says so instead of offering to join. */
export async function wasRemoved(student: Student | null, groupId: string): Promise<boolean> {
  if (!student) return false;
  return (await getGroupMemberRow(groupId, student.id))?.role === "removed";
}

// --- views (the only shapes a route returns) ----------------------------------------------

export function groupView(m: Membership): GroupView {
  return viewOfGroup(m.group, m.member, m.members, m.reported, m.board);
}

export async function myGroups(student: Student): Promise<GroupListItem[]> {
  const rows = await listMyGroups(student.id);
  const reported = rows.length ? await reportedGroupIds(student.id) : new Set<string>();
  return Promise.all(rows.map(async ({ group, member }) => listItemOf(group, member, await countGroupMembers(group.id), reported.has(group.id))));
}

// --- create and join ---------------------------------------------------------------------------

export async function createGroup(
  student: Student,
  kind: unknown,
  rawName: unknown,
): Promise<{ id: string } | { error: CreateRefusal | "invalid" } | { error: "name"; message: string }> {
  if (!isGroupKind(kind)) return { error: "invalid" };
  const cleaned = groupNameFor(kind, rawName);
  if (!cleaned.ok) return { error: "name", message: GROUP_NAME_COPY[cleaned.problem] };
  const name = cleaned.name;
  const nickname = freeNickname([], rand)!;
  for (let i = 0; i < 6; i++) {
    const res = await createGroupRow(student.id, generateJoinCode(rand), name, kind, nickname);
    if (res !== "code_taken") return /^[0-9a-f-]{36}$/i.test(res) ? { id: res } : { error: res as CreateRefusal };
  }
  return { error: "code_taken" };
}

/** Null when this address may look up a code; else the refusal. */
export async function joinBlocked(address: string): Promise<boolean> {
  return (await isLimited(GROUP_CODE_MISSES_PER_IP, address)) || (await isLimited(GROUP_JOINS_PER_IP, address));
}

/**
 * What /join/<code> shows. A code that matches no open group counts as a
 * miss for this address (GROUP_CODE_MISSES_PER_IP), as wrong class codes do.
 */
export async function joinPreview(code: string, address: string): Promise<{ group: GroupRow; preview: JoinPreview } | "not_found" | "too_many"> {
  if (await isLimited(GROUP_CODE_MISSES_PER_IP, address)) return "too_many";
  const group = await getGroupByCode(code);
  if (!group || group.archived_at !== null) {
    await hit(GROUP_CODE_MISSES_PER_IP, address);
    return "not_found";
  }
  return { group, preview: previewOf(group, await countGroupMembers(group.id)) };
}

export async function joinGroup(student: Student, code: string, via: JoinVia, address: string): Promise<{ outcome: JoinOutcome; id?: string } | "not_found" | "too_many"> {
  if (await joinBlocked(address)) return "too_many";
  const found = await joinPreview(code, address);
  if (typeof found === "string") return found;
  await hit(GROUP_JOINS_PER_IP, address);
  const { group } = found;
  for (let i = 0; i < 6; i++) {
    const taken = (await listGroupMembers(group.id)).map((m) => m.nickname);
    const nickname = freeNickname(taken, rand);
    if (!nickname) return { outcome: "full" };
    const outcome = (await joinGroupRow(group.id, student.id, nickname, via)) as JoinOutcome;
    if (outcome !== "nickname_taken") return { outcome, id: outcome === "joined" || outcome === "already" ? group.id : undefined };
  }
  return { outcome: "nickname_taken" };
}

// --- a member's actions --------------------------------------------------------------------------

export type GroupAction = "leave" | "reroll" | "optOut" | "optIn" | "rotate" | "remove" | "archive" | "report" | "boardOn" | "boardOff";
export type ActionResult = { ok: true; left?: boolean } | { error: "owner_only" | "owner_must_archive" | "not_found" | "self" | "busy" | "invalid" | "unavailable" };

/** One action by a member who already passed requireGroupMember. */
export async function groupAction(m: Membership, action: unknown, target?: unknown): Promise<ActionResult> {
  const owner = m.member.role === "owner";
  switch (action) {
    case "leave":
      // The owner closes the group instead: a group never loses its owner.
      if (owner) return { error: "owner_must_archive" };
      await updateGroupMember(m.group.id, m.member.student_id, { left_at: new Date().toISOString() });
      return { ok: true, left: true };
    case "reroll": {
      for (let i = 0; i < 6; i++) {
        const nickname = freeNickname(m.members.map((x) => x.nickname), rand, m.member.nickname);
        if (!nickname) return { error: "busy" };
        if (await updateGroupMember(m.group.id, m.member.student_id, { nickname })) return { ok: true };
      }
      return { error: "busy" };
    }
    case "optOut":
    case "optIn":
      await updateGroupMember(m.group.id, m.member.student_id, { board_opt_out: action === "optOut" });
      return { ok: true };
    case "rotate": {
      if (!owner) return { error: "owner_only" };
      for (let i = 0; i < 6; i++) if (await setGroupCode(m.group.id, generateJoinCode(rand))) return { ok: true };
      return { error: "busy" };
    }
    case "remove": {
      if (!owner) return { error: "owner_only" };
      if (typeof target !== "string") return { error: "invalid" };
      const who = m.members.find((x) => x.nickname === target);
      if (!who) return { error: "not_found" };
      if (who.student_id === m.member.student_id) return { error: "self" };
      await updateGroupMember(m.group.id, who.student_id, { left_at: new Date().toISOString(), role: "removed" });
      return { ok: true };
    }
    case "report": {
      // Phase F3: a member of a friend group reports its name. Kept for the
      // reporter only; nothing tells the owner who it was.
      if (m.group.kind !== "friends") return { error: "invalid" };
      if (owner) return { error: "self" };
      if ((await reportGroupRow(m.group.id, m.member.student_id, m.group.name)) === "unavailable") return { error: "unavailable" };
      return { ok: true };
    }
    case "boardOn":
    case "boardOff":
      // Phase H: the owner decides whether the group sees a weekly board.
      if (!owner) return { error: "owner_only" };
      await setGroupBoard(m.group.id, action === "boardOn");
      return { ok: true };
    case "archive":
      if (!owner) return { error: "owner_only" };
      await archiveGroupRow(m.group.id);
      return { ok: true, left: true };
    default:
      return { error: "invalid" };
  }
}

// --- the class group's before/after export (master fix Phase G3) -------------------------

/**
 * The CSV for the owner of a class group; null for anyone else (the route
 * answers 404, as for a group they are not in). Nicknames only
 * (lib/groups/export.ts).
 */
export async function classExportCsv(m: Membership): Promise<string | null> {
  if (m.group.kind !== "class" || m.member.role !== "owner") return null;
  const tests = await lineTestsForStudents(m.members.map((x) => x.student_id));
  return toExportCsv(beforeAfterRows(m.members, tests));
}
