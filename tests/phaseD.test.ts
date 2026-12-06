/**
 * Master fix Phase D (2026-12-06): honest pre/post.
 * No answer or explanation reaches the browser before the questions after,
 * in 人生 or in 課程; every bank version is bumped; the questions after sit
 * on the line's last part inside the stage; every scored unit has 3 or more
 * questions; a student mid-chapter at the release gets no mixed pair.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/phaseD.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CHAPTERS, isPostPart, partOf } from "@/lib/lifeGame/chapters";
import { STATE_VERSION } from "@/lib/lifeGame/constants";
import { newGame, type GameContext } from "@/lib/lifeGame/engine";
import { newStory } from "@/lib/lifeGame/story";
import { LifeStateSchema } from "@/lib/lifeGame/types";
import { courseOutline } from "@/lib/curriculum";
import { LINES } from "@/lib/lines";
import { PRE_POST_BANK_VERSION, publicQuestions, getPrePostQuestions } from "@/lib/prePostQuestions";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const CTX: GameContext = { completed: new Set(), profile: {}, studentLoanMonthly: null };

test("D5: every line's bank version is one up from before Phase D, with the note", () => {
  const before: Record<string, number> = { zhiya: 2, qixin: 3, cunqian: 2, xinyong: 3, touzi: 2, zhapian: 2, xuedai: 2, baoshui: 3, zuwu: 2, baoxian: 2, chuangye: 2, caiwujuece: 2 };
  for (const l of LINES) assert.equal(PRE_POST_BANK_VERSION[l.slug], before[l.slug] + 1, l.slug);
  assert.match(read("lib/prePostQuestions.ts"), /Every line \+1 \(master fix Phase D, D5/);
});

test("D4: no client component imports the bank; pages hand the browser questions without answers", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(path.join(ROOT, dir))) {
      const rel = path.join(dir, f);
      if (statSync(path.join(ROOT, rel)).isDirectory()) walk(rel);
      else if (/\.tsx?$/.test(f)) files.push(rel);
    }
  };
  ["app", "components", "lib"].forEach(walk);
  const client = files.filter((f) => /^\s*["']use client["']/.test(read(f)));
  assert.ok(client.length > 20);
  for (const f of client) {
    for (const line of read(f).split("\n").filter((l) => l.includes("@/lib/prePostQuestions"))) {
      assert.match(line, /^import type /, `${f} may import only types from the bank: ${line}`);
    }
  }
  // The shape the browser gets.
  const pub = publicQuestions(getPrePostQuestions("qixin"));
  assert.ok(pub.length > 0);
  assert.doesNotMatch(JSON.stringify(pub), /"answer"|"explain"/);
  assert.match(read("app/(game)/line/[slug]/test/[phase]/page.tsx"), /questions=\{publicQuestions\(questions\)\}/);
  assert.match(read("app/api/class/join/route.ts"), /publicQuestions\(getPrePostQuestions/);
  assert.match(read("app/api/class/submit/route.ts"), /scoreAnswers\(questions, b\.answers\)/);
  // 人生's chapter page has always sent only id, question and options.
  assert.match(read("app/(app)/life/chapter/[key]/page.tsx"), /\.map\(\(q\) => \(\{ id: q\.id, q: q\.q, options: q\.options \}\)\)/);
  // The one-week review shows bank questions only after the post.
  assert.match(read("app/(game)/line/[slug]/review/page.tsx"), /postTaken \? getPrePostQuestions/);
});

test("D7: in 人生 the questions are one at a time, and the pre ends on 好，玩完這一章再看答案 only", () => {
  const src = read("components/life/LifeChapter.tsx");
  assert.match(src, /好，玩完這一章再看答案/);
  assert.match(src, /function Asking\(/);
  assert.match(src, /props\.questions\[props\.at\]/);
  // The pre's reply is not read for a score or answers.
  assert.match(src, /async function submitPre\(\) \{\s*const d = await post\(\{ step: "pre", answers \}\);\s*if \(d\) setPreSent\(true\);\s*\}/);
  assert.match(read("lib/lifeGame/lifeServer.ts"), /const isPost = \(body as \{ step\?: unknown \} \| null\)\?\.step === "finish" && !!res\.score;/);
});

test("D7: the questions after sit on the line's last part inside the stage of its first part", () => {
  for (const c of CHAPTERS) {
    const posts = c.parts.filter(isPostPart);
    assert.equal(posts.length, 1, c.slug);
    const stage = c.parts[0].trigger.stage;
    assert.equal(posts[0].trigger.stage, stage, c.slug);
    const later = c.parts.slice(c.parts.indexOf(posts[0]) + 1);
    assert.ok(later.every((p) => p.trigger.stage !== stage), `${c.slug}: nothing in the stage after the post part`);
  }
  // 詐騙線: the pair is in the prologue (part 3), not years later in the bridge.
  assert.equal(isPostPart(partOf("zhapian:3")!), true);
  assert.equal(isPostPart(partOf("zhapian:5")!), false);
  assert.equal(isPostPart(partOf("qixin:2")!), true);
  assert.equal(isPostPart(partOf("qixin:1")!), false);
});

test("an old save (version 3) reads as the current version with its quick scores unpaired", () => {
  const story = newStory();
  story.quick = { qixin: { pre: 2, post: null, total: 3 } } as unknown as typeof story.quick;
  const v3 = JSON.parse(JSON.stringify({ ...newGame(5, CTX), version: 3, story }));
  const parsed = LifeStateSchema.parse(v3);
  assert.ok(STATE_VERSION >= 4);
  assert.equal(parsed.version, STATE_VERSION);
  assert.deepEqual(parsed.story!.quick.qixin, { pre: 2, post: null, total: 3, bank: null });
});

test("D13: every scored unit has 3 or more scored questions; the 60% pass mark is unchanged", () => {
  for (const l of LINES) {
    for (const m of courseOutline(l.slug).modules) {
      if (m.scored > 0) assert.ok(m.scored >= 3, `${l.slug} ${m.title}: ${m.scored}`);
    }
  }
  assert.match(read("lib/curriculum.ts"), /DEFAULT_PASS/);
});

test("the browser's replies, on the dev store: 人生 and 課程 pres carry no answers; posts do; no mixed-version pair", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "phase-d-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/phaseDFlow.ts")], {
      cwd: dir,
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_PATH: path.join(dir, "node_modules"),
        NODE_ENV: "test",
        USE_DEV_STORE: "1",
        NEXT_PUBLIC_LIFE_MAIN: "1",
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        TSX_TSCONFIG_PATH: path.join(ROOT, "tsconfig.json"),
      },
      timeout: 120_000,
    });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /phase D flow: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
