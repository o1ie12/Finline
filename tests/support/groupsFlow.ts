/**
 * The 組隊 flows on the dev store, run by tests/groups.test.ts in a child
 * process (cwd = a throwaway folder, so .devstore.json is its own, and a
 * stub for "server-only"). Exits non-zero on the first failed assertion.
 * Owner deletion is SQL (a trigger) and is tested in
 * supabase/test/run-redesign-migrations.sh instead.
 */
import assert from "node:assert/strict";
import { createStudent } from "@/lib/db";
import { ALLOWED_RESPONSE_KEYS, readJoinCode } from "@/lib/groups/rules";
import { createGroup, groupAction, groupView, joinGroup, joinPreview, myGroups, requireGroupMember, wasRemoved } from "@/lib/groups/server";
import type { Student } from "@/lib/types";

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
  for (const s of students) {
    for (const v of [s.id, s.name, s.school, s.access_code]) if (v) assert.ok(!json.includes(v), `${label}: carries ${v}`);
  }
}

async function main() {
  const mk = (n: number) => createStudent({ name: `測試學生${n}`, school: `測試高中${n}`, grade: "11" });
  const [a, b, c, d, e] = await Promise.all([1, 2, 3, 4, 5].map(mk));
  const all = [a, b, c, d, e];
  const ip = "10.0.0.1";

  // create: a typed name, checked on the server
  assert.deepEqual(await createGroup(a, "friends", "   "), { error: "name", message: "幫組隊取個名字。" });
  assert.deepEqual(await createGroup(a, "party", "放學後"), { error: "invalid" });
  const made = await createGroup(a, "friends", "放學後");
  assert.ok("id" in made);
  const id = made.id;

  // requireGroupMember: nobody but members
  assert.equal(await requireGroupMember(null, id), null);
  assert.equal(await requireGroupMember(b, id), null);
  assert.equal(await requireGroupMember(a, "not-a-uuid"), null);
  assert.equal(await requireGroupMember(a, "00000000-0000-4000-8000-000000000000"), null);
  const mA = await requireGroupMember(a, id);
  assert.ok(mA);
  const code = mA.group.join_code;
  assert.ok(readJoinCode(code).ok);

  // the access code is never a 組隊碼
  assert.deepEqual(readJoinCode(a.access_code), { ok: false, reason: "login_code" });

  // join, with where the link came from
  const p = await joinPreview(code, ip);
  assert.ok(typeof p !== "string");
  onlyAllowed("preview", p.preview, all);
  assert.deepEqual(await joinGroup(b, code, "line", ip), { outcome: "joined", id });
  assert.deepEqual(await joinGroup(b, code, "copy", ip), { outcome: "already", id });
  const mB = await requireGroupMember(b, id);
  assert.ok(mB);
  assert.equal(mB.member.joined_via, "line");
  assert.notEqual(mB.member.nickname, mA.member.nickname);

  // the views carry nicknames only
  onlyAllowed("group", groupView(mB), all);
  onlyAllowed("list", await myGroups(b), all);

  // friends limit: two
  const a2 = await createGroup(a, "friends", "午休小組");
  assert.ok("id" in a2);
  const c2 = await createGroup(c, "friends", "週末練功");
  assert.ok("id" in c2);
  const code2 = (await requireGroupMember(a, a2.id))!.group.join_code;
  const code3 = (await requireGroupMember(c, c2.id))!.group.join_code;
  assert.equal(((await joinGroup(b, code2, "code", ip)) as { outcome: string }).outcome, "joined");
  assert.equal(((await joinGroup(b, code3, "code", ip)) as { outcome: string }).outcome, "limit_friends");

  // class limit: one; owned limit: three
  const cls = await createGroup(a, "class", "全班一起");
  assert.ok("id" in cls);
  assert.deepEqual(await createGroup(a, "friends", "一起存錢"), { error: "limit_owned" });
  const clsCode = (await requireGroupMember(a, cls.id))!.group.join_code;
  assert.equal(((await joinGroup(d, clsCode, "code", ip)) as { outcome: string }).outcome, "joined");
  assert.deepEqual(await createGroup(d, "class", "同班組隊"), { error: "limit_class" });

  // member actions
  assert.deepEqual(await groupAction(mB, "rotate"), { error: "owner_only" });
  assert.deepEqual(await groupAction(mB, "remove", mA.member.nickname), { error: "owner_only" });
  assert.deepEqual(await groupAction(mB, "archive"), { error: "owner_only" });
  assert.deepEqual(await groupAction(mB, "dance"), { error: "invalid" });
  assert.deepEqual(await groupAction(mB, "reroll"), { ok: true });
  const rerolled = (await requireGroupMember(b, id))!.member.nickname;
  assert.notEqual(rerolled, mB.member.nickname);
  assert.deepEqual(await groupAction(mB, "optOut"), { ok: true });
  assert.equal((await requireGroupMember(b, id))!.member.board_opt_out, true);
  assert.equal(groupView((await requireGroupMember(b, id))!).youOptedOut, true);
  assert.equal(groupView((await requireGroupMember(a, id))!).youOptedOut, false);
  assert.deepEqual(await groupAction(mB, "optIn"), { ok: true });
  assert.equal((await requireGroupMember(b, id))!.member.board_opt_out, false);
  assert.deepEqual(await groupAction(mA, "leave"), { error: "owner_must_archive" });
  assert.deepEqual(await groupAction(mA, "remove", mA.member.nickname), { error: "self" });
  assert.deepEqual(await groupAction(mA, "remove", "沒有這個人"), { error: "not_found" });

  // rotate: the old code stops working, members stay
  assert.deepEqual(await groupAction(mA, "rotate"), { ok: true });
  const newCode = (await requireGroupMember(a, id))!.group.join_code;
  assert.notEqual(newCode, code);
  assert.equal(await joinPreview(code, ip), "not_found");
  assert.ok(await requireGroupMember(b, id));

  // remove: out, and cannot come back
  assert.equal(((await joinGroup(e, newCode, "ig", ip)) as { outcome: string }).outcome, "joined");
  const eNick = (await requireGroupMember(e, id))!.member.nickname;
  const mA2 = (await requireGroupMember(a, id))!;
  assert.deepEqual(await groupAction(mA2, "remove", eNick), { ok: true });
  assert.equal(await requireGroupMember(e, id), null);
  assert.equal(((await joinGroup(e, newCode, "code", ip)) as { outcome: string }).outcome, "removed");
  assert.equal(await wasRemoved(e, id), true);
  assert.equal(await wasRemoved(b, id), false);
  assert.equal(await wasRemoved(null, id), false);

  // leave: out, and can come back
  assert.deepEqual(await groupAction((await requireGroupMember(b, id))!, "leave"), { ok: true, left: true });
  assert.equal(await requireGroupMember(b, id), null);
  assert.equal(((await joinGroup(b, newCode, "code", ip)) as { outcome: string }).outcome, "joined");

  // archive: 404 for everyone, the code is dead, the owner's slot is free
  assert.deepEqual(await groupAction((await requireGroupMember(a, id))!, "archive"), { ok: true, left: true });
  assert.equal(await requireGroupMember(a, id), null);
  assert.equal(await requireGroupMember(b, id), null);
  assert.equal(await joinPreview(newCode, ip), "not_found");
  assert.ok("id" in (await createGroup(a, "friends", "一起存錢")));

  // IP limits: 20 wrong codes in 15 minutes, then nothing is looked up
  const bad = "10.0.0.2";
  for (let i = 0; i < 20; i++) assert.equal(await joinPreview("ZZZ-000", bad), "not_found");
  assert.equal(await joinPreview("ZZZ-000", bad), "too_many");
  assert.equal(await joinPreview(code2, bad), "too_many");
  assert.equal(await joinGroup(c, code2, "code", bad), "too_many");
  // 120 join attempts an hour from one address
  const busy = "10.0.0.3";
  for (let i = 0; i < 120; i++) assert.notEqual(await joinGroup(b, code2, "code", busy), "too_many");
  assert.equal(await joinGroup(b, code2, "code", busy), "too_many");

  console.log("groups flow: ok");
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
