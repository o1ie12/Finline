/**
 * The care session's storage on the dev store (docs/care-pilot.md 4.4, 8).
 * Run by tests/careSession.test.ts in a child process with its own
 * .devstore.json and a stub for "server-only".
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStudent, endCareSession, getCareSessionByCode, insertCareHelpTap, insertCarePlayer, listCareHelpSteps, listCarePlayers, updateCarePlayer } from "@/lib/db";
import { openSession, playerView, sessionOpen } from "@/lib/care/server";
import { checkQuestions, summarize, isStep } from "@/lib/care/session";

async function main() {
  const host = await createStudent({ name: "場次主持", school: "測試", grade: "10" });
  const other = await createStudent({ name: "別人", school: "測試", grade: "10" });
  const made = await openSession(host.id, "care");
  assert.ok(made !== "too_many");
  assert.match(made.code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal((await getCareSessionByCode(made.code))?.audience, "care");
  assert.ok(sessionOpen(made));

  // A host keeps at most three open.
  assert.notEqual(await openSession(host.id, "default"), "too_many");
  assert.notEqual(await openSession(host.id, "default"), "too_many");
  assert.equal(await openSession(host.id, "default"), "too_many");

  const answers = checkQuestions("default").map((q) => q.answer);
  const wrong = answers.map((a) => (a + 1) % 4);
  for (let i = 0; i < 4; i++) {
    const p = await insertCarePlayer(made.id, `玩家${i}`);
    await updateCarePlayer(p.id, { step: "fraud", pre: wrong });
    await updateCarePlayer(p.id, { step: "end", post: answers, finished_at: new Date().toISOString() });
  }
  await insertCareHelpTap(made.id, "lease");
  await insertCareHelpTap(made.id, "lease");
  await insertCareHelpTap(made.id, "fraud");

  const rows = await listCarePlayers(made.id);
  const four = summarize(rows.map((p) => ({ step: isStep(p.step) ? p.step : "pre", pre: p.pre, post: p.post })), await listCareHelpSteps(made.id));
  assert.equal(four.joined, 4);
  assert.equal(four.reached.end, 4);
  assert.equal(four.averagesHidden, true);
  assert.equal(four.preMean, null);
  assert.ok(four.questions.every((q) => q.pre === null && q.post === null));
  assert.deepEqual(four.help, [{ step: "lease", taps: 2 }, { step: "fraud", taps: 1 }]);

  const fifth = await insertCarePlayer(made.id, "玩家4");
  const five = summarize([...rows, fifth].map((p) => ({ step: isStep(p.step) ? p.step : "pre", pre: p.pre, post: p.post })), []);
  assert.equal(five.averagesHidden, false);
  assert.equal(five.preMean, 0);
  assert.equal(five.postMean, 5);
  assert.ok(five.questions.every((q) => q.pre === 0 && q.post === 100));

  const view = playerView(rows[0], made);
  assert.deepEqual(Object.keys(view).sort(), ["audience", "ended", "nickname", "playerId", "postRight", "preRight", "step", "total"]);
  assert.equal(view.preRight, 0);
  assert.equal(view.postRight, 5);

  // What is stored: the session row and the player row hold the 4.4 fields only.
  const store = JSON.parse(readFileSync(".devstore.json", "utf8"));
  assert.deepEqual(Object.keys(store.care_sessions[0]).sort(), ["audience", "code", "created_at", "ended_at", "host_student_id", "id", "last_active_at", "playlist", "status"]);
  assert.deepEqual(Object.keys(store.care_players[0]).sort(), ["finished_at", "id", "joined_at", "nickname", "post", "pre", "session_id", "step", "updated_at"]);
  assert.deepEqual(Object.keys(store.care_help_taps[0]).sort(), ["at", "session_id", "step"]);

  // Only the host ends it; then it is closed.
  assert.equal(await endCareSession(made.id, other.id), false);
  assert.equal(await endCareSession(made.id, host.id), true);
  assert.equal(sessionOpen((await getCareSessionByCode(made.code))!), false);
  console.log("CARE_SESSION_FLOW_OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
