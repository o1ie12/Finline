/**
 * 「你拿到徽章」 notices on the dev store, run by tests/groups.test.ts in a
 * child process (its own throwaway .devstore.json). Exits non-zero on the
 * first failed assertion.
 */
import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { createStudent, getStudentBadges, markBadgeSeen } from "@/lib/db";
import { badgeNotices, noteBadges } from "@/lib/ledger/server";
import { adoptStory } from "@/lib/lifeGame/lifeCore";
import { loadOrCreateSolo, persist, resetSolo } from "@/lib/lifeGame/server";
import type { LifeState } from "@/lib/lifeGame/types";

const withMilestone = (state: LifeState, id: string): LifeState => {
  const next = structuredClone(state);
  next.story!.milestones = [...new Set([...next.story!.milestones, id])];
  return next;
};

async function main() {
  const st = await createStudent({ name: "測試學生", school: "測試高中", grade: "11" });

  // A guest has no notices.
  assert.deepEqual(await badgeNotices(null, null), []);

  const g = await loadOrCreateSolo(st);
  assert.ok(!("error" in g));
  const start = g.state.story ? g.state : adoptStory(g.state);
  let save = await persist(g.save, start);
  assert.ok(save);
  assert.deepEqual(await badgeNotices(st.id, start.story), []);

  // A new badge creates exactly one notice, and saving again adds none.
  const earned = withMilestone(start, "ef3");
  save = await persist(save, earned);
  assert.ok(save);
  save = await persist(save, structuredClone(earned));
  assert.ok(save);
  const notices = await badgeNotices(st.id, earned.story);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].id, "ef3");
  assert.equal(notices[0].label, "三個月的底氣");
  assert.ok(notices[0].moment.length > 0);

  // Still there on a reload until it is opened; opening marks it seen for good.
  assert.equal((await badgeNotices(st.id, earned.story)).length, 1);
  await markBadgeSeen(st.id, "ef3");
  assert.deepEqual(await badgeNotices(st.id, earned.story), []);
  assert.equal((await getStudentBadges(st.id)).length, 1, "the badge itself stays");

  // A reset, and earning it again in the new life, brings no notice back.
  const reset = await resetSolo(st);
  assert.ok(reset && !("cooldownUntil" in reset));
  const fresh = reset.state.story ? reset.state : adoptStory(reset.state);
  let save2 = await persist(reset.save, fresh);
  assert.ok(save2);
  save2 = await persist(save2, withMilestone(fresh, "ef3"));
  assert.ok(save2);
  assert.deepEqual(await badgeNotices(st.id, fresh.story), []);

  // The ledger write fails (the store can't be written): no badge, no notice, no throw.
  // (Root ignores the read-only folder, so there this step can't fail the write.)
  if (process.getuid?.() !== 0) {
    chmodSync(process.cwd(), 0o555);
    try {
      await noteBadges(st.id, ["dca"], new Date());
    } finally {
      chmodSync(process.cwd(), 0o755);
    }
    assert.ok(!(await getStudentBadges(st.id)).some((b) => b.badge_id === "dca"));
    assert.deepEqual(await badgeNotices(st.id, fresh.story), []);
  }

  console.log("badge notice flow: ok");
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
