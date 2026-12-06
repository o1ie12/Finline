/**
 * Phase C, item 3: a student who already did 消費線's units in 課程 gets
 * recaps in 人生, not the units again. Dev store; run by tests/phaseC.test.ts
 * in a child process with its own .devstore.json.
 */
import assert from "node:assert/strict";
import { createStudent, upsertModuleProgress } from "@/lib/db";
import { chapterStep, lifeAction, loadLife } from "@/lib/lifeGame/lifeServer";
import { lifeView } from "@/lib/lifeGame/lifeView";

async function main() {
  const st = await createStudent({ name: "課程先修", school: "測試高中", grade: "11" });
  // Both of 消費線's units done in 課程 (心理站 1, 記帳站 2).
  await upsertModuleProgress(st.id, 1, 2, 2);
  await upsertModuleProgress(st.id, 2, 3, 3);

  for (const action of [
    { type: "onboard", school: { track: "general", dept: null } },
    { type: "payday", save: "some" },
    { type: "card", option: "basic" },
  ]) {
    const r = await lifeAction(st, { action });
    assert.ok(r.ok, JSON.stringify(r));
  }
  let life = await loadLife(st);
  assert.ok(!("error" in life));
  // /map and /life agree before the moment comes: 消費線 is 2/2 on the route.
  const before = lifeView(life.state, life.ctx, life.story, { stationsDone: life.stationsDone });
  const qixin = before.route.find((r) => r.slug === "qixin")!;
  assert.equal(qixin.partsDone, 2);
  assert.equal(qixin.status, "done");

  // The month ends; the part comes as a recap, not the unit.
  const ended = await lifeAction(st, { action: { type: "endMonth" } });
  assert.ok(ended.ok);
  life = ended.life;
  const v = lifeView(life.state, life.ctx, life.story, { stationsDone: life.stationsDone });
  assert.equal(v.offer?.key, "qixin:1");
  assert.ok(v.offer?.recap, "a recap, not the unit");
  assert.match(v.offer!.recap!.lesson, /大腦/);
  assert.equal(v.main.kind, "payday", "the month goes on");

  const skillBefore = life.story.skills.manage;
  const recap = await chapterStep(st, "qixin:1", { step: "recap" });
  assert.ok(recap.ok, JSON.stringify(recap));
  assert.equal(recap.life.story.chapters["qixin:1"]?.status, "done");
  assert.equal(recap.life.story.skills.manage, skillBefore + 1, "what finishing the part gives");
  assert.equal(recap.score, undefined, "no quick questions in a recap");

  // A part whose unit was not done in 課程 can't be closed by a recap.
  for (const action of [{ type: "payday", save: "none" }, { type: "card", option: "skip" }, { type: "endMonth" }]) {
    const r = await lifeAction(st, { action });
    assert.ok(r.ok, JSON.stringify(r));
  }
  const notDone = await chapterStep(st, "zhiya:1", { step: "recap" });
  assert.deepEqual(notDone.ok ? null : notDone.error, "station_not_done");

  console.log("recap flow: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
