/**
 * Master fix Phase F3 on the dev store: class groups take presets only, and
 * a member's 「檢舉這個組隊」 hides the name for them alone. Run by
 * tests/phaseF.test.ts in a child process with its own .devstore.json.
 */
import assert from "node:assert/strict";
import { createStudent } from "@/lib/db";
import { ALLOWED_RESPONSE_KEYS, GROUP_NAMES, REPORTED_NAME } from "@/lib/groups/rules";
import { createGroup, groupAction, groupView, joinGroup, myGroups, reportedBy, requireGroupMember } from "@/lib/groups/server";

const keysOf = (v: unknown, out = new Set<string>()): Set<string> => {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) (out.add(k), keysOf(x, out));
  return out;
};

async function main() {
  const mk = (n: number) => createStudent({ name: `檢舉測試${n}`, school: "測試高中", grade: "11" });
  const [owner, member, other, teacher] = await Promise.all([1, 2, 3, 4].map(mk));
  const ip = "10.0.0.9";

  // Class groups: presets only, never a typed name.
  assert.deepEqual(await createGroup(teacher, "class", "三年二班"), { error: "name", message: "班級組隊從這幾個名字裡選一個。" });
  const cls = await createGroup(teacher, "class", GROUP_NAMES.class[1]);
  assert.ok("id" in cls, JSON.stringify(cls));

  // Friend groups: typed, cleaned.
  const made = await createGroup(owner, "friends", "放學後吃宵夜");
  assert.ok("id" in made, JSON.stringify(made));
  const ownerM = (await requireGroupMember(owner, made.id))!;
  const code = groupView(ownerM).code;
  for (const s of [member, other]) assert.equal(((await joinGroup(s, code, "line", ip)) as { outcome: string }).outcome, "joined");

  // Before: everyone sees the name; members may report, the owner may not.
  const before = groupView((await requireGroupMember(member, made.id))!);
  assert.equal(before.name, "放學後吃宵夜");
  assert.equal(before.canReport, true);
  assert.equal(before.youReported, false);
  const ownerBefore = groupView((await requireGroupMember(owner, made.id))!);
  assert.equal(ownerBefore.canReport, false);
  assert.deepEqual(await groupAction(ownerM, "report"), { error: "self" }, "the owner cannot report their own group");

  // The member reports.
  assert.deepEqual(await groupAction((await requireGroupMember(member, made.id))!, "report"), { ok: true });
  assert.deepEqual(await groupAction((await requireGroupMember(member, made.id))!, "report"), { ok: true }, "twice is fine, kept once");
  const after = groupView((await requireGroupMember(member, made.id))!);
  assert.equal(after.name, REPORTED_NAME);
  assert.equal(after.youReported, true);
  assert.equal((await myGroups(member)).find((g) => g.id === made.id)?.name, REPORTED_NAME, "the list hides it too");
  assert.equal(await reportedBy(member, made.id), true, "the join page hides it too");

  // Nobody else is told: the owner and another member see the same view as before.
  const ownerAfter = groupView((await requireGroupMember(owner, made.id))!);
  assert.equal(ownerAfter.name, "放學後吃宵夜");
  assert.equal(groupView((await requireGroupMember(other, made.id))!).name, "放學後吃宵夜");
  assert.deepEqual(ownerBefore, ownerAfter, "the owner's view does not change at all");
  for (const v of [after, ownerAfter]) for (const k of keysOf(v)) assert.ok(ALLOWED_RESPONSE_KEYS.has(k), `key ${k}`);
  assert.doesNotMatch(JSON.stringify(ownerAfter), new RegExp(`${member.id}|檢舉測試2|report`), "nothing about the reporter");

  // A class group has no report (its name is a preset).
  const clsMember = await mk(5);
  const clsCode = groupView((await requireGroupMember(teacher, (cls as { id: string }).id))!).code;
  assert.equal(((await joinGroup(clsMember, clsCode, "code", ip)) as { outcome: string }).outcome, "joined");
  const clsM = (await requireGroupMember(clsMember, (cls as { id: string }).id))!;
  assert.equal(groupView(clsM).canReport, false);
  assert.deepEqual(await groupAction(clsM, "report"), { error: "invalid" });

  console.log("phase F flow: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
