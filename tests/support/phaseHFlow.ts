/**
 * Master fix Phase H on the dev store: the 組隊 weekly board (H3) and kept
 * class codes (H2). Run by tests/phaseH.test.ts in a child process with its
 * own .devstore.json and a stub for "server-only".
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { taipeiWeekStart } from "@/lib/ledger/rules";
import { keepUntil } from "@/lib/classRooms";
import {
  closeClassRoomAsHost,
  createClassRoom,
  createStudent,
  getClassRoom,
  joinClassRoom,
  listOpenClassRoomsForHost,
  restartKeptClassRoom,
  setClassRoomKeep,
  setClassRoomStatus,
} from "@/lib/db";
import { ALLOWED_RESPONSE_KEYS } from "@/lib/groups/rules";
import { createGroup, groupAction, groupView, joinGroup, requireGroupMember } from "@/lib/groups/server";
import type { ClassParticipant, ClassRoom, GroupMemberRow, ScoreEvent, Student, StudentBadge } from "@/lib/types";

type Store = { group_members: GroupMemberRow[]; score_events?: ScoreEvent[]; student_badges?: StudentBadge[]; class_rooms: ClassRoom[]; class_participants: ClassParticipant[] };
const readStore = () => JSON.parse(readFileSync(".devstore.json", "utf8")) as Store;
const writeStore = (s: Store) => writeFileSync(".devstore.json", JSON.stringify(s));

function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      out.add(k);
      keysOf(x, out);
    }
  }
  return out;
}
function onlyAllowed(label: string, value: unknown, students: Student[]) {
  for (const k of keysOf(value)) assert.ok(ALLOWED_RESPONSE_KEYS.has(k), `${label}: key ${k} is not allowed`);
  const json = JSON.stringify(value);
  for (const s of students) for (const v of [s.id, s.name, s.school, s.access_code]) if (v) assert.ok(!json.includes(v), `${label}: carries ${v}`);
}

async function board() {
  const now = new Date();
  const week = taipeiWeekStart(now);
  const students: Student[] = [];
  for (let i = 0; i < 6; i++) students.push(await createStudent({ name: `看板${i}`, school: "看板高中", grade: "10" }));
  const [owner, ...rest] = students;
  const made = await createGroup(owner, "friends", "看板小組");
  assert.ok("id" in made);
  const m0 = (await requireGroupMember(owner, made.id))!;
  const code = groupView(m0).code!;
  for (const s of rest) assert.deepEqual(await joinGroup(s, code, "copy", "10.0.0.8"), { outcome: "joined", id: made.id });

  // Everyone joined before this week (the board counts from the next Monday).
  const store = readStore();
  const earlier = new Date(now.getTime() - 10 * 86400_000).toISOString();
  for (const m of store.group_members) if (m.group_id === made.id) m.joined_at = earlier;
  const ev = (student_id: string, n: number, counts = true, week_start = week): ScoreEvent[] =>
    Array.from({ length: n }, (_, k) => ({ student_id, kind: "station_clear", ref: `cunqian:${k + 1}`, earned_at: now.toISOString(), week_start, day: week, counts }));
  store.score_events = [
    ...(store.score_events ?? []),
    ...ev(rest[0].id, 3),
    ...ev(rest[1].id, 2),
    ...ev(rest[2].id, 1),
    ...ev(rest[3].id, 4, false), // over the daily cap: not counted
    ...ev(rest[3].id, 5, true, "2020-01-06"), // another week
  ];
  store.student_badges = [...(store.student_badges ?? []), { student_id: rest[0].id, badge_id: "dca", earned_at: now.toISOString(), seen_at: null }];
  writeStore(store);

  // Off by default: nobody sees a board.
  let view = groupView((await requireGroupMember(rest[0], made.id))!);
  assert.equal(view.boardOn, false);
  assert.equal(view.board, null);

  // Only the owner turns it on.
  assert.deepEqual(await groupAction((await requireGroupMember(rest[0], made.id))!, "boardOn"), { error: "owner_only" });
  assert.deepEqual(await groupAction((await requireGroupMember(owner, made.id))!, "boardOn"), { ok: true });

  view = groupView((await requireGroupMember(rest[4], made.id))!);
  assert.equal(view.boardOn, true);
  const b = view.board!;
  assert.equal(b.counted, 6);
  assert.match(b.weekLabel, /\d/);
  assert.deepEqual(
    b.ranking?.map((r) => [r.place, r.clears]),
    [
      [1, 3],
      [2, 2],
      [3, 1],
    ],
  );
  assert.deepEqual(b.ranking?.[0].badges, ["開始定期定額"], "a badge shows by its label, never its id");
  onlyAllowed("board view", view, students);

  // A member who opts out is not ranked; the others move up.
  await groupAction((await requireGroupMember(rest[0], made.id))!, "optOut");
  const after = groupView((await requireGroupMember(owner, made.id))!).board!;
  assert.deepEqual(
    after.ranking?.map((r) => r.clears),
    [2, 1],
  );

  // Someone who joined this week is not counted until next Monday.
  const late = await createStudent({ name: "看板晚到", school: "看板高中", grade: "10" });
  await joinGroup(late, code, "copy", "10.0.0.8");
  assert.equal(groupView((await requireGroupMember(late, made.id))!).board!.counted, 6);

  // Off again: gone for everyone.
  assert.deepEqual(await groupAction((await requireGroupMember(owner, made.id))!, "boardOff"), { ok: true });
  assert.equal(groupView((await requireGroupMember(rest[1], made.id))!).board, null);
}

async function keptRooms() {
  const host = await createStudent({ name: "保留老師", school: "看板高中", grade: "12" });
  const other = await createStudent({ name: "別的老師", school: "看板高中", grade: "12" });
  const now = new Date();
  const r1 = await createClassRoom("cunqian", host.id);
  const r2 = await createClassRoom("zhapian", host.id);
  assert.equal((await listOpenClassRoomsForHost(host.id)).length, 2);

  // Only the host keeps a room.
  assert.equal(await setClassRoomKeep(r1.id, other.id, keepUntil(now)), "not_found");
  assert.equal(await setClassRoomKeep(r1.id, host.id, keepUntil(now)), "ok");
  assert.ok((await getClassRoom(r1.id))!.keep_until);

  // Sixty days unused: the kept room is still open, the other one is not.
  const store = readStore();
  const old = new Date(now.getTime() - 60 * 86400_000).toISOString();
  for (const r of store.class_rooms) if (r.id === r1.id || r.id === r2.id) Object.assign(r, { created_at: old, last_active_at: old, started_at: null });
  writeStore(store);
  assert.deepEqual(
    (await listOpenClassRoomsForHost(host.id)).map((r) => r.id),
    [r1.id],
  );

  // A round ends; the kept room still counts toward the limit and can run again.
  assert.equal((await setClassRoomStatus(r1.id, r1.host_token, "active")).ok, true);
  await joinClassRoom(r1.id, "小明");
  await setClassRoomStatus(r1.id, r1.host_token, "finished");
  assert.deepEqual(
    (await listOpenClassRoomsForHost(host.id)).map((r) => r.id),
    [r1.id],
    "a finished kept room stays in the host's list",
  );
  assert.equal(await restartKeptClassRoom(r2.id, host.id), null, "an ordinary room cannot run again");
  assert.equal(await restartKeptClassRoom(r1.id, other.id), null, "only the host");
  const again = (await restartKeptClassRoom(r1.id, host.id))!;
  assert.equal(again.status, "waiting");
  assert.equal(again.code, r1.code, "the same code");
  assert.equal(readStore().class_participants.filter((p) => p.room_id === r1.id).length, 0, "the last round's answers are cleared");

  // A finished room cannot be kept, and a 人生 room never.
  assert.equal(await setClassRoomKeep(r2.id, host.id, keepUntil(now)), "ok", "r2 is idle but not finished");
  await closeClassRoomAsHost(r2.id, host.id);
  assert.equal(await setClassRoomKeep(r2.id, host.id, keepUntil(now)), "not_found");
  const s2 = readStore();
  const life = s2.class_rooms.find((r) => r.id === r1.id)!;
  s2.class_rooms.push({ ...life, id: "9d0c3b1a-2222-4abc-8def-000000000035", code: "LIFE35", kind: "life", keep_until: null });
  writeStore(s2);
  assert.equal(await setClassRoomKeep("9d0c3b1a-2222-4abc-8def-000000000035", host.id, keepUntil(now)), "not_found");

  // Closing a kept room stops keeping it.
  assert.ok(await closeClassRoomAsHost(r1.id, host.id));
  assert.equal((await getClassRoom(r1.id))!.keep_until, null);
  // (only the test's own 人生 room is left in the host's list)
  assert.deepEqual(
    (await listOpenClassRoomsForHost(host.id)).map((r) => r.kind),
    ["life"],
  );
}

async function main() {
  await board();
  await keptRooms();
  console.log("PHASE_H_FLOW_OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
