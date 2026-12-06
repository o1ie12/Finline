/**
 * User-flow E3: progress counts both ways. The course → life way is
 * tests/support/recapFlow.ts; this is life → course: a station played inside
 * 人生 shows as done on /map and on /line/{slug}, read the way those pages
 * read it. Dev store; run by tests/userFlow.test.ts in a child process with
 * its own .devstore.json.
 */
import assert from "node:assert/strict";
import { createStudent, getLatestSimulationRunsByLine, getLineCompletions, getProgress, getTaskResults } from "@/lib/db";
import { buildLineStations } from "@/lib/buildStations";
import { getLine } from "@/lib/lines";
import { chapterInfo, lifeAction, loadLife } from "@/lib/lifeGame/lifeServer";
import { effectiveMode } from "@/lib/modeModel";
import { programView } from "@/lib/programView";
import { allLineStatuses, moduleDoneSet } from "@/lib/progressModel";
import { lineContent } from "@/lib/tasks/registry";
import { submitTask } from "@/lib/tasks/submit";

async function main() {
  const st = await createStudent({ name: "人生先走", school: "測試高中", grade: "11" });
  for (const action of [
    { type: "onboard", school: { track: "general", dept: null } },
    { type: "payday", save: "some" },
    { type: "card", option: "basic" },
    { type: "endMonth" },
  ]) {
    const r = await lifeAction(st, { action });
    assert.ok(r.ok, JSON.stringify(r));
  }

  // 消費線's first station, played from its chapter (?life=qixin:1). The second attempt finishes it, whatever the score.
  const lesson = lineContent("qixin")!.lessons.find((l) => l.placement === "station" && l.stationId === 1)!;
  const writes: Promise<unknown>[] = [];
  for (let i = 0; i < 2; i++) {
    const r = await submitTask(st, { taskSetId: lesson.task.id, answers: {}, hookAnswer: null, life: "qixin:1" }, (work) => {
      writes.push(work());
    });
    assert.ok(!("error" in r), JSON.stringify(r));
  }
  await Promise.all(writes);

  const results = (await getTaskResults(st.id)).filter((x) => x.task_set_id === lesson.task.id);
  assert.equal(results.length, 2);
  assert.ok(results.every((x) => x.context === "life"), "stored as played in the life");

  // The life sees the station done, so the part can close.
  const life = await loadLife(st);
  assert.ok(!("error" in life));
  assert.equal(chapterInfo(life, "qixin:1")?.stationDone, true);

  // /map reads it (app/(app)/(tabs)/map/page.tsx).
  const mode = effectiveMode(st.mode);
  const [progress, runsByLine, completed] = await Promise.all([getProgress(st.id), getLatestSimulationRunsByLine(st.id), getLineCompletions(st.id)]);
  assert.ok(moduleDoneSet(progress).has(1));
  const courses = programView({ statuses: allLineStatuses(progress, runsByLine, mode, completed), progress, runsByLine, mode });
  const qixin = courses.find((c) => c.slug === "qixin")!;
  assert.equal(qixin.state, "started");
  assert.ok(qixin.done >= 1, `done ${qixin.done}`);

  // /line/qixin reads it (app/(app)/line/[slug]/page.tsx).
  const built = buildLineStations(getLine("qixin")!, progress, null, mode);
  assert.equal(built.find((r) => r.key === "qixin-m1")?.status, "done");

  console.log("life to course flow: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
