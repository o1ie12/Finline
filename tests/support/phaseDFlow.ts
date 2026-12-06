/**
 * Master fix Phase D on the dev store: what the browser gets back from the
 * questions before and after, in 人生 (chapter steps) and in 課程 (the
 * course's pre/post test), and a student mid-chapter at the release. Run by
 * tests/phaseD.test.ts in a child process with its own .devstore.json.
 */
import assert from "node:assert/strict";
import { createLineTest, createStudent, getLineTests, upsertModuleProgress } from "@/lib/db";
import { chapterReply, chapterStep, lifeAction, loadLife, quickQuestions } from "@/lib/lifeGame/lifeServer";
import { persist } from "@/lib/lifeGame/server";
import { submitLineTest } from "@/lib/lineTest";
import { getPrePostQuestions, prePostBankVersion } from "@/lib/prePostQuestions";
import type { Student } from "@/lib/types";

const noKey = (json: unknown) => {
  const text = JSON.stringify(json);
  assert.doesNotMatch(text, /"answer"|"explain"/, `no answer or explanation in ${text.slice(0, 200)}`);
};

async function act(st: Student, action: object) {
  const r = await lifeAction(st, { action });
  assert.ok(r.ok, JSON.stringify(r));
  return r;
}

/** Month 0, then months 1 and 2, with the parts that open along the way finished (not 消費線 2). */
async function toQixinTwo(st: Student, onQixinOne: () => Promise<void>) {
  await act(st, { type: "onboard", school: { track: "general", dept: null } });
  await act(st, { type: "payday", save: "some" });
  await act(st, { type: "card", option: "basic" });
  await act(st, { type: "endMonth" });
  await onQixinOne();
  for (const option of ["skip", "never"]) {
    await act(st, { type: "payday", save: "none" });
    await act(st, { type: "card", option });
    if (option === "never") break;
    await act(st, { type: "endMonth" });
  }
  // zhiya:1 opened after month 1 (a one-part line: questions before and
  // after); play it so month 2 can end.
  const l = await loadLife(st);
  assert.ok(!("error" in l));
  const zq = Object.fromEntries(quickQuestions(l.state.seed, "zhiya").map((q) => [q.id, 0]));
  assert.ok((await chapterStep(st, "zhiya:1", { step: "pre", answers: zq })).ok);
  assert.ok((await chapterStep(st, "zhiya:1", { step: "start" })).ok);
  await upsertModuleProgress(st.id, 39, 2, 2);
  const z = await chapterStep(st, "zhiya:1", { step: "finish", answers: zq });
  assert.ok(z.ok, JSON.stringify(z));
  noKey(chapterReply({ step: "pre" }, z, "zhiya:1"));
  await act(st, { type: "endMonth" });
}

async function main() {
  // --- 人生 ----------------------------------------------------------------
  const st = await createStudent({ name: "前後測", school: "測試高中", grade: "11" });
  const bank = quickQuestions(0, "qixin"); // only for the shape; the save's seed picks the real ones
  assert.ok(bank.length > 0);
  let preAnswers: Record<string, number> = {};
  await toQixinTwo(st, async () => {
    const life = await loadLife(st);
    assert.ok(!("error" in life));
    const qs = quickQuestions(life.state.seed, "qixin");
    // Every answer right before, so the pair can be read back exactly.
    preAnswers = Object.fromEntries(qs.map((q) => [q.id, q.answer]));
    const pre = await chapterStep(st, "qixin:1", { step: "pre", answers: preAnswers });
    assert.ok(pre.ok, JSON.stringify(pre));
    const reply = chapterReply({ step: "pre" }, pre, "qixin:1");
    noKey(reply);
    assert.equal(reply.score, null, "no score after the questions before");
    assert.equal(reply.reveal, null);
    // Part 1 is not the post part (D7): 消費線 2 is, in the same stage.
    assert.equal(reply.info?.needsPost, false);
    await chapterStep(st, "qixin:1", { step: "start" });
    await upsertModuleProgress(st.id, 1, 2, 2);
    const fin = await chapterStep(st, "qixin:1", { step: "finish" });
    assert.ok(fin.ok, JSON.stringify(fin));
    noKey(chapterReply({ step: "finish" }, fin, "qixin:1"));
  });

  let life = await loadLife(st);
  assert.ok(!("error" in life));
  assert.equal(life.story.chapters["qixin:2"]?.status, "open");
  assert.equal(life.story.quick.qixin?.bank, prePostBankVersion("qixin"));
  await chapterStep(st, "qixin:2", { step: "start" });
  await upsertModuleProgress(st.id, 2, 3, 3);
  // Every answer wrong after: the skill point is for finishing, never for the score.
  const qs = quickQuestions(life.state.seed, "qixin");
  const wrong = Object.fromEntries(qs.map((q) => [q.id, (q.answer + 1) % q.options.length]));
  const skillBefore = life.story.skills.manage;
  const post = await chapterStep(st, "qixin:2", { step: "finish", answers: wrong });
  assert.ok(post.ok, JSON.stringify(post));
  const reply = chapterReply({ step: "finish" }, post, "qixin:2");
  assert.deepEqual(reply.score, { score: 0, total: qs.length });
  assert.equal(reply.before, qs.length, "the student's own score before, on the same bank");
  assert.equal(reply.reveal?.length, qs.length);
  assert.ok(reply.reveal!.every((r) => typeof r.answer === "number" && typeof r.explain === "string"));
  assert.equal(post.life.story.skills.manage, skillBefore + 2, "finishing the part (+1) and answering after (+1), whatever the score");

  // A student mid-chapter at the release: answered before on the old bank (a
  // version 3 save has no `bank`), answers after on the new one: no pair.
  const mid = await createStudent({ name: "跨版本", school: "測試高中", grade: "11" });
  await toQixinTwo(mid, async () => {
    const l = await loadLife(mid);
    assert.ok(!("error" in l));
    await chapterStep(mid, "qixin:1", { step: "start" });
    await upsertModuleProgress(mid.id, 1, 2, 2);
    await chapterStep(mid, "qixin:1", { step: "finish" });
  });
  life = await loadLife(mid);
  assert.ok(!("error" in life));
  const total = quickQuestions(life.state.seed, "qixin").length;
  const old = { ...life.state, story: { ...life.story, quick: { qixin: { pre: 2, post: null, total, bank: null } } } };
  assert.ok(await persist(life.save, old));
  await createLineTest({ student_id: mid.id, line_slug: "qixin", phase: "pre", score: 2, total, bank_version: prePostBankVersion("qixin") - 1, context: "life" });
  await chapterStep(mid, "qixin:2", { step: "start" });
  await upsertModuleProgress(mid.id, 2, 3, 3);
  const qsMid = quickQuestions(life.state.seed, "qixin");
  const midPost = await chapterStep(mid, "qixin:2", { step: "finish", answers: Object.fromEntries(qsMid.map((q) => [q.id, q.answer])) });
  assert.ok(midPost.ok, JSON.stringify(midPost));
  assert.equal(chapterReply({ step: "finish" }, midPost, "qixin:2").before, null, "an old-bank score before is never paired");

  // --- 課程 ----------------------------------------------------------------
  const course = await createStudent({ name: "課程前後測", school: "測試高中", grade: "11" });
  const all = getPrePostQuestions("cunqian");
  const right = Object.fromEntries(all.map((q) => [q.id, q.answer]));
  const firstWrong = { ...right, [all[0].id]: (all[0].answer + 1) % all[0].options.length };

  const guestPre = await submitLineTest(null, { line_slug: "cunqian", phase: "pre", answers: right });
  assert.equal(guestPre.status, 401);
  noKey(guestPre.json);

  const cPre = await submitLineTest(course, { line_slug: "cunqian", phase: "pre", answers: firstWrong });
  assert.equal(cPre.status, 200);
  noKey(cPre.json);
  assert.deepEqual(Object.keys(cPre.json).sort(), ["saved", "test_id"], "a pre gets nothing about itself back, not even its score");

  const cPost = await submitLineTest(course, { line_slug: "cunqian", phase: "post", answers: right });
  assert.equal(cPost.status, 200);
  assert.equal(cPost.json.score, all.length);
  assert.equal(cPost.json.before, all.length - 1);
  assert.equal(cPost.json.delta, 1);
  const results = cPost.json.results as { id: string; answer: number; explain: string }[];
  assert.equal(results.length, all.length);
  assert.ok(results.every((r) => typeof r.answer === "number" && typeof r.explain === "string"));

  const again = await submitLineTest(course, { line_slug: "cunqian", phase: "pre", answers: right });
  assert.equal(again.status, 409, "no pre after a post on the same bank");
  noKey(again.json);

  // A pre on the old bank (before the release) is not paired with a post on the new one.
  const crossed = await createStudent({ name: "課程跨版本", school: "測試高中", grade: "11" });
  await createLineTest({ student_id: crossed.id, line_slug: "cunqian", phase: "pre", score: 3, total: all.length, bank_version: prePostBankVersion("cunqian") - 1 });
  const crossedPost = await submitLineTest(crossed, { line_slug: "cunqian", phase: "post", answers: right });
  assert.equal(crossedPost.json.before, null);
  assert.equal(crossedPost.json.delta, null);
  const tests = await getLineTests(crossed.id, "cunqian");
  assert.equal(tests.pre, null, "the old pre is not on the current bank");
  assert.ok(tests.earlier.pre);

  console.log("phase D flow: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
