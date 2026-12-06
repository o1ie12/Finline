/**
 * Master fix Phase F (2026-12-06): 人生 words at sign-up, the 學習卡
 * picture (D17), class group presets and 「檢舉這個組隊」 (migration 32).
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/phaseF.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { GROUP_NAMES, groupNameFor } from "@/lib/groups/rules";
import { SIGNUP_WORDS } from "@/lib/signupWords";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");

test("F1: with 人生 on, sign-up says 存下你的人生 / 建立帳號，繼續過 / 回到我的人生", () => {
  assert.equal(process.env.NEXT_PUBLIC_LIFE_MAIN, "1", "run with NEXT_PUBLIC_LIFE_MAIN=1");
  assert.equal(SIGNUP_WORDS.title, "存下你的人生");
  assert.deepEqual(SIGNUP_WORDS.headline, ["存下", "你的人生。"]);
  assert.equal(SIGNUP_WORDS.create, "建立帳號，繼續過");
  assert.equal(SIGNUP_WORDS.done, "回到我的人生");
  // the course-only site keeps its words
  const words = read("lib/signupWords.ts");
  for (const old of ["拿一張", "建立並開始上課", "開始上課"]) assert.match(words, new RegExp(old));
  // nothing hard-codes them any more
  for (const f of ["app/(site)/signup/page.tsx", "components/SignupForm.tsx", "components/LearnCard.tsx"]) {
    const src = read(f);
    assert.match(src, /SIGNUP_WORDS\./, f);
    assert.doesNotMatch(src, /拿一張|建立並開始上課|"開始上課"|>\s*開始上課\s*</, f);
  }
});

test("F1: every link home says where it goes (我的人生 with 人生 on), from one flag", () => {
  const flags = read("lib/flags.ts");
  assert.match(flags, /export const MY_HOME = LIFE_MAIN \? "我的人生" : "我的學習";/);
  assert.match(read("components/SiteHeader.tsx"), /\{MY_HOME\}/);
  assert.match(read("components/SiteFooter.tsx"), /\{MY_HOME\}<\/HomeLink>/);
  for (const f of ["app/(app)/(tabs)/review/page.tsx", "app/(game)/tools/page.tsx", "app/(game)/line/[slug]/certificate/page.tsx", "app/(game)/line/[slug]/simulation/page.tsx"]) {
    assert.doesNotMatch(read(f), /回到我的學習/, f);
    assert.match(read(f), /HOME_LABEL/, f);
  }
});

test("F2 (D17): 存下我的學習卡 draws the nickname and code in the browser; no upload, no QR, no code in a name", () => {
  const card = read("components/LearnCard.tsx");
  assert.match(card, /^"use client";/);
  assert.match(card, /存下我的學習卡/);
  assert.match(card, /canvas\.toBlob\(/);
  assert.doesNotMatch(card, /fetch\(|XMLHttpRequest|sendBeacon/, "never uploaded");
  assert.doesNotMatch(card, /import [^;]*qr|qrcode/i, "no QR library");
  assert.match(card, /new File\(\[blob\], "finline-學習卡\.png"/, "a fixed file name, not the code");
  assert.match(read("components/SignupForm.tsx"), /<LearnCard name=\{name\.trim\(\)\} code=\{code\} \/>/);
});

test("F3: a class group's name is a preset; a friend group's is typed and checked", () => {
  for (const n of GROUP_NAMES.class) assert.deepEqual(groupNameFor("class", n), { ok: true, name: n });
  assert.deepEqual(groupNameFor("class", "三年二班"), { ok: false, problem: "preset" });
  assert.deepEqual(groupNameFor("class", ` ${GROUP_NAMES.class[0]}`), { ok: false, problem: "preset" });
  assert.deepEqual(groupNameFor("friends", "放學後吃宵夜"), { ok: true, name: "放學後吃宵夜" });
  assert.deepEqual(groupNameFor("friends", "加我0912345"), { ok: false, problem: "contact" });
  const form = read("components/groups/CreateGroup.tsx");
  assert.match(form, /kind === "class" \? \(\s*<div className=\{s\.suggest\} role="radiogroup"/, "no text box for a class group");
});

test("F3: migration 32 keeps reports with RLS on and no policies, and has a down file", () => {
  const up = read("supabase/migration-32-group-reports.sql");
  assert.match(up, /create table if not exists public\.group_reports/);
  assert.match(up, /enable row level security/);
  assert.doesNotMatch(up, /create policy/i);
  assert.match(read("supabase/migration-32-group-reports-down.sql"), /drop table if exists public\.group_reports/);
  assert.match(read("supabase/test/run-redesign-migrations.sh"), /migration-32-group-reports\.sql/);
  // only the reporter's own reports are ever read
  assert.match(read("lib/db.ts"), /from\("group_reports"\)\.select\("group_id"\)\.eq\("reporter_student_id", studentId\)/);
});

test("F3 on the dev store: presets for class groups; a member's report hides the name for them only", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "phase-f-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/phaseFFlow.ts")], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, NODE_PATH: path.join(dir, "node_modules"), NODE_ENV: "test", USE_DEV_STORE: "1", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", TSX_TSCONFIG_PATH: path.join(ROOT, "tsconfig.json") },
      timeout: 120_000,
    });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /phase F flow: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
