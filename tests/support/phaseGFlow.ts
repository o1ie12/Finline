/**
 * Master fix Phase G on the dev store: hashed codes (G1), 換一組代碼 ending
 * other sessions (G2), and the class group's before/after export (G3). Run
 * by tests/phaseG.test.ts in a child process with its own .devstore.json.
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { hashAccessCode, readUidCookie, signUidCookie, uidCookieValid } from "@/lib/accessCodeHash";
import { changeStudentCode, createLineTest, createStudent, getStudentByCode, getStudentById, studentsMissingCodeHash } from "@/lib/db";
import { GROUP_NAMES } from "@/lib/groups/rules";
import { classExportCsv, createGroup, groupView, joinGroup, requireGroupMember } from "@/lib/groups/server";
import { prePostBankVersion } from "@/lib/prePostQuestions";

async function main() {
  // --- G1: a new student's code is stored with its hash; sign-in uses the hash.
  const a = await createStudent({ name: "雜湊一", school: "測試高中", grade: "11" });
  assert.match(a.access_code, /^[A-Z0-9]{6}$/);
  const stored = JSON.parse(readFileSync(".devstore.json", "utf8")) as { students: { id: string; access_code: string | null; access_code_hash?: string | null; session_epoch?: number }[] };
  const rowA = stored.students.find((s) => s.id === a.id)!;
  assert.equal(rowA.access_code_hash, hashAccessCode(a.access_code));
  assert.equal(rowA.session_epoch, 0);
  assert.equal((await getStudentByCode(a.access_code))?.id, a.id);

  // A student from before Phase G (plain code, no hash) still signs in, and gets the hash then.
  const legacyId = "0b7d1f3e-1111-4abc-8def-000000000001";
  stored.students.push({ ...rowA, id: legacyId, access_code: "LEG4CY", access_code_hash: undefined, session_epoch: undefined });
  writeFileSync(".devstore.json", JSON.stringify(stored));
  assert.equal((await studentsMissingCodeHash()).length, 1);
  assert.equal((await getStudentByCode("LEG4CY"))?.id, legacyId);
  assert.equal((await getStudentById(legacyId))?.access_code_hash, hashAccessCode("LEG4CY"));
  assert.equal((await studentsMissingCodeHash()).length, 0);

  // --- G2: 換一組代碼. The old code stops working, the new one works, the epoch moves on.
  const oldCookie = signUidCookie(a.id, 0);
  const bareCookie = a.id; // an fs_uid from before Phase G
  assert.ok(uidCookieValid(readUidCookie(oldCookie)!, (await getStudentById(a.id))!));
  assert.ok(uidCookieValid(readUidCookie(bareCookie)!, (await getStudentById(a.id))!));
  const changed = (await changeStudentCode(a.id))!;
  assert.notEqual(changed.code, a.access_code);
  assert.equal(changed.epoch, 1);
  assert.equal(await getStudentByCode(a.access_code), null, "the old code signs no one in");
  const after = (await getStudentByCode(changed.code))!;
  assert.equal(after.id, a.id);
  assert.equal(after.session_epoch, 1);
  assert.equal(uidCookieValid(readUidCookie(oldCookie)!, after), false, "a signed cookie for the old epoch is refused");
  assert.equal(uidCookieValid(readUidCookie(bareCookie)!, after), false, "an unsigned cookie is refused once the epoch moved");
  assert.ok(uidCookieValid(readUidCookie(signUidCookie(a.id, 1))!, after), "this device's new cookie works");

  // --- step 4 of the rollout: hashed only. No plain code is stored or read.
  process.env.ACCESS_CODES_HASHED_ONLY = "1";
  const b = await createStudent({ name: "雜湊二", school: "測試高中", grade: "10" });
  const rowB = (JSON.parse(readFileSync(".devstore.json", "utf8")) as typeof stored).students.find((s) => s.id === b.id)!;
  assert.equal(rowB.access_code, null, "hashed only: the plain code is not stored");
  assert.equal(rowB.access_code_hash, hashAccessCode(b.access_code));
  assert.equal((await getStudentByCode(b.access_code))?.id, b.id, "and it still signs in");
  const legacyPlain = "PLA1N0";
  const s2 = JSON.parse(readFileSync(".devstore.json", "utf8")) as typeof stored;
  s2.students.push({ ...rowB, id: "0b7d1f3e-1111-4abc-8def-000000000002", access_code: legacyPlain, access_code_hash: null });
  writeFileSync(".devstore.json", JSON.stringify(s2));
  assert.equal(await getStudentByCode(legacyPlain), null, "hashed only: an unhashed plain code is not read");
  const c2 = (await changeStudentCode(b.id))!;
  assert.equal((JSON.parse(readFileSync(".devstore.json", "utf8")) as typeof stored).students.find((s) => s.id === b.id)!.access_code, null);
  assert.equal((await getStudentByCode(c2.code))?.id, b.id);
  delete process.env.ACCESS_CODES_HASHED_ONLY;

  // --- G3: the class group's export: owner only, nicknames only.
  const mk = (n: number) => createStudent({ name: `匯出測試${n}`, school: "某某高中", grade: "11" });
  const [teacher, s1, s3] = await Promise.all([1, 2, 3].map(mk));
  const cls = (await createGroup(teacher, "class", GROUP_NAMES.class[0])) as { id: string };
  const code = groupView((await requireGroupMember(teacher, cls.id))!).code;
  for (const s of [s1, s3]) assert.equal(((await joinGroup(s, code, "code", "10.0.0.7")) as { outcome: string }).outcome, "joined");
  const v = prePostBankVersion("cunqian");
  await createLineTest({ student_id: s1.id, line_slug: "cunqian", phase: "pre", score: 2, total: 5, bank_version: v });
  await createLineTest({ student_id: s1.id, line_slug: "cunqian", phase: "post", score: 4, total: 5, bank_version: v });
  await createLineTest({ student_id: s3.id, line_slug: "cunqian", phase: "pre", score: 3, total: 5, bank_version: v });
  await createLineTest({ student_id: s3.id, line_slug: "cunqian", phase: "post", score: 5, total: 5, bank_version: v, context: "life" });
  const ownerM = (await requireGroupMember(teacher, cls.id))!;
  const csv = (await classExportCsv(ownerM))!;
  const nick = (id: string) => ownerM.members.find((m) => m.student_id === id)!.nickname;
  const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
  assert.deepEqual(lines, ["暱稱,課程,前測,後測,進步（題）", `${nick(s1.id)},存錢線,2/5,4/5,+2`, `${nick(s3.id)},存錢線,3/5,,`]);
  for (const s of [teacher, s1, s3]) {
    for (const secret of [s.id, s.name, s.school, s.access_code]) assert.ok(!csv.includes(secret), `the export never carries ${secret}`);
  }
  assert.equal(await classExportCsv((await requireGroupMember(s1, cls.id))!), null, "a member gets nothing");
  const fr = (await createGroup(s1, "friends", "放學後")) as { id: string };
  assert.equal(await classExportCsv((await requireGroupMember(s1, fr.id))!), null, "a friend group has no export");

  console.log("phase G flow: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
