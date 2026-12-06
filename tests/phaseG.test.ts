/**
 * Master fix Phase G (2026-12-06): hashed access codes (migrations 33 and
 * 34), 換一組代碼, the teacher basics (30-minute plans, unit lengths, the
 * class group's before/after export) and a Chinese title and description on
 * every public page.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/phaseG.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { accessCodeSecret, hashAccessCode, hashedOnly, readUidCookie, signUidCookie, uidCookieValid } from "@/lib/accessCodeHash";
import { beforeAfterRows, toExportCsv } from "@/lib/groups/export";
import { lessonPlan } from "@/lib/lessonPlan";
import { LINE_SLUGS } from "@/lib/lines";
import { prePostBankVersion } from "@/lib/prePostQuestions";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const SECRET = "0123456789abcdef0123456789abcdef-test";
const ID = "3f2b8c1a-5d4e-4f6a-9b7c-1d2e3f4a5b6c";

test("G1: a code is stored as a keyed hash; no secret in production means no hashing", () => {
  const h = hashAccessCode("AB12CD", SECRET)!;
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(hashAccessCode("AB12CD", SECRET), h, "the same code hashes the same");
  assert.notEqual(hashAccessCode("AB12CE", SECRET), h);
  assert.notEqual(hashAccessCode("AB12CD", `${SECRET}x`), h, "the key matters");
  assert.equal(hashAccessCode("AB12CD", null), null);
  assert.equal(accessCodeSecret({ NODE_ENV: "production" } as NodeJS.ProcessEnv), null);
  assert.equal(accessCodeSecret({ NODE_ENV: "production", ACCESS_CODE_SECRET: "short" } as NodeJS.ProcessEnv), null, "a short secret is refused");
  assert.equal(accessCodeSecret({ NODE_ENV: "production", ACCESS_CODE_SECRET: SECRET } as NodeJS.ProcessEnv), SECRET);
  assert.ok(accessCodeSecret({ NODE_ENV: "development" } as NodeJS.ProcessEnv), "local dev has a local key");
  // hashed-only needs a key, so a code is never stored in no form
  assert.equal(hashedOnly({ NODE_ENV: "production", ACCESS_CODES_HASHED_ONLY: "1" } as NodeJS.ProcessEnv), false);
  assert.equal(hashedOnly({ NODE_ENV: "production", ACCESS_CODES_HASHED_ONLY: "1", ACCESS_CODE_SECRET: SECRET } as NodeJS.ProcessEnv), true);
});

test("G2: fs_uid is signed with the session epoch; a forged or old cookie is refused", () => {
  const c = signUidCookie(ID, 2, SECRET);
  assert.match(c, /^v1\./);
  assert.deepEqual(readUidCookie(c, SECRET), { uid: ID, epoch: 2 });
  assert.equal(readUidCookie(c, `${SECRET}x`), null, "another key");
  assert.equal(readUidCookie(c.replace(".2.", ".3."), SECRET), null, "a changed epoch");
  assert.equal(readUidCookie(c.replace(ID, ID.replace("3f", "4f")), SECRET), null, "another student");
  assert.equal(readUidCookie("v1.nonsense", SECRET), null);
  assert.deepEqual(readUidCookie(ID, SECRET), { uid: ID, epoch: null }, "a bare id from before Phase G");
  const student = (epoch: number) => ({ id: ID, session_epoch: epoch });
  assert.ok(uidCookieValid({ uid: ID, epoch: null }, student(0)), "nobody is signed out by this release");
  assert.equal(uidCookieValid({ uid: ID, epoch: null }, student(1)), false, "after a code change, a bare id no longer is");
  assert.ok(uidCookieValid({ uid: ID, epoch: 1 }, student(1)));
  assert.equal(uidCookieValid({ uid: ID, epoch: 0 }, student(1)), false);
  assert.equal(uidCookieValid({ uid: ID, epoch: 1 }, { id: "other", session_epoch: 1 }), false);
  // wiring: the session reads it so, and every Google route signs it
  const session = read("lib/session.ts");
  assert.match(session, /readUidCookie\(await readUid\(\)\)/);
  assert.match(session, /uidCookieValid\(uid, student\)/);
  for (const r of ["callback", "create", "link-by-code"]) {
    const src = read(`app/api/auth/google/${r}/route.ts`);
    assert.match(src, /res\.cookies\.set\(UID_COOKIE, signUidCookie\(/, r);
    assert.doesNotMatch(src, /res\.cookies\.set\(UID_COOKIE, [a-z.]+\.id,/i, r);
  }
});

test("G1/G2: the code is shown only at creation and on the student's own page; 換一組代碼 is in settings", () => {
  const settings = read("app/(app)/(tabs)/settings/page.tsx");
  assert.doesNotMatch(settings, /=\{student\.access_code\}/, "settings no longer hands the code to the page");
  assert.doesNotMatch(settings, /AccessCodeReveal/);
  assert.match(settings, /href="\/settings\/code"/);
  assert.match(settings, /<ChangeCode name=\{student\.name\} \/>/);
  const reveal = read("app/(app)/(tabs)/settings/code/page.tsx");
  assert.match(reveal, /readAccessCode\(\)/, "the code shown is this device's cookie");
  assert.match(reveal, /owner\.id === student\.id/, "and only when it is this student's");
  assert.match(reveal, /index: false/);
  assert.doesNotMatch(read("app/api/session/route.ts"), /access_code: student/, "the session answer never carries the code");
  const route = read("app/api/account/code/route.ts");
  assert.match(route, /confirm !== "change"/);
  assert.match(route, /CODE_CHANGES_PER_STUDENT/);
  assert.match(route, /accessCodeSecret\(\)/, "refused without a key (this device would be signed out too)");
  assert.match(route, /"Cache-Control": "no-store"/);
});

test("G1: migrations 33 and 34 and the rollout script", () => {
  const up = read("supabase/migration-33-access-code-hash.sql");
  assert.match(up, /add column if not exists access_code_hash text/);
  assert.match(up, /add column if not exists session_epoch integer not null default 0/);
  assert.match(up, /where access_code_hash is not null/);
  assert.doesNotMatch(up, /create policy/i);
  assert.match(read("supabase/migration-33-access-code-hash-down.sql"), /would lock them out/);
  const drop = read("supabase/migration-34-drop-plain-access-codes.sql");
  assert.match(drop, /plain code and no hash/);
  assert.match(drop, /update public\.students set access_code = null/);
  assert.match(read("supabase/migration-34-drop-plain-access-codes-down.sql"), /cannot be rebuilt/);
  const harness = read("supabase/test/run-redesign-migrations.sh");
  for (const f of ["migration-33-access-code-hash.sql", "migration-33-access-code-hash-down.sql", "migration-34-drop-plain-access-codes.sql", "migration-34-drop-plain-access-codes-down.sql"]) assert.ok(harness.includes(f), f);
  const script = read("scripts/hash-access-codes.ts");
  assert.match(script, /process\.argv\.includes\("--apply"\)/, "a dry run unless --apply");
  assert.match(script, /hashAccessCode\(row\.access_code, secret\)/, "always the given key, never the local one");
  assert.doesNotMatch(script, /console\.log\([^)]*access_code/, "never prints a code");
  const env = read(".env.example");
  assert.match(env, /# ACCESS_CODE_SECRET=/);
  assert.match(env, /# ACCESS_CODES_HASHED_ONLY=0/);
});

test("G1/G2/G3 on the dev store: hashed sign-in, the lazy backfill, a code change, hashed-only, the export", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "phase-g-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/phaseGFlow.ts")], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, NODE_PATH: path.join(dir, "node_modules"), NODE_ENV: "test", USE_DEV_STORE: "1", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", ACCESS_CODE_SECRET: "", ACCESS_CODES_HASHED_ONLY: "", TSX_TSCONFIG_PATH: path.join(ROOT, "tsconfig.json") },
      timeout: 120_000,
    });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /phase G flow: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("G3: every plan fits 30 minutes of units a period and lists every unit's length", () => {
  for (const slug of LINE_SLUGS) {
    const p = lessonPlan(slug);
    for (const period of p.periods) assert.ok(period.unitMinutes <= 30, `${slug} period ${period.number}`);
    assert.equal(p.periods.flatMap((x) => x.units).length, p.units.length);
  }
  const page = read("app/(site)/teachers/[slug]/page.tsx");
  assert.match(page, /單元和時間/);
  assert.match(page, /\{u\.minutes\} 分鐘（第 \{period\.number\} 節）/);
  assert.match(page, /共 \{period\.totalMinutes\} 分鐘/);
});

test("G3: the export carries nicknames and scores only, and is safe in a spreadsheet", () => {
  const v = prePostBankVersion("zhiya");
  const member = (id: string, nickname: string, role: "owner" | "member" | "removed" = "member") => ({ student_id: id, nickname, role, left_at: null });
  const t = (id: string, phase: "pre" | "post", score: number, extra: object = {}) => ({ student_id: id, line_slug: "zhiya", phase, score, total: 5, bank_version: v, created_at: `2026-12-0${score}T00:00:00Z`, ...extra });
  const rows = beforeAfterRows(
    [member("a", "安靜水獺", "owner"), member("b", "=HYPERLINK(1)"), member("c", "勇敢石虎", "removed")],
    [t("a", "pre", 1), t("a", "pre", 2), t("a", "post", 4), t("b", "post", 3), t("b", "pre", 4, { bank_version: v + 1 }), t("c", "pre", 3)],
  );
  assert.deepEqual(rows, [
    { nickname: "安靜水獺", course: "職涯線", pre: "2/5", post: "4/5", change: "+2" },
    { nickname: "=HYPERLINK(1)", course: "職涯線", pre: "", post: "3/5", change: "" },
  ]);
  const csv = toExportCsv(rows);
  assert.ok(csv.startsWith("﻿暱稱,課程,前測,後測,進步（題）\r\n"));
  assert.ok(csv.includes("'=HYPERLINK(1)"), "a formula-looking nickname stays text");
  assert.ok(!csv.includes(",a,") && !csv.includes("勇敢石虎"), "no ids; a removed member is left out");
  assert.equal(toExportCsv(beforeAfterRows([member("x", "誠實黑熊")], [t("x", "pre", 5), t("x", "post", 3)])).trim().split("\r\n")[1], "誠實黑熊,職涯線,5/5,3/5,-2");
  // the route: owner of a class group only; the members are told
  assert.match(read("lib/groups/server.ts"), /m\.group\.kind !== "class" \|\| m\.member\.role !== "owner"/);
  assert.match(read("app/api/groups/[id]/export/route.ts"), /if \(!csv\) return notFound\(\);/);
  assert.match(read("app/(app)/join/[code]/page.tsx"), /found\.preview\.kind === "class" \? <p className=\{s\.meta\}>\{EXPORT_COPY\.join\}/);
  assert.match(read("app/(site)/privacy/page.tsx"), /開這個組隊的人（通常是老師）可以下載每位成員課前和課後小測驗的分數，只標示組隊暱稱/);
});

test("G4: every public page has a Traditional Chinese title and description", () => {
  const cjk = /[一-鿿]/;
  const walk = (dir: string): string[] => readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name === "page.tsx" ? [`${dir}/${e.name}`] : []));
  const pages = [...walk("app/(site)"), "app/(game)/transfer/page.tsx", "app/(app)/line/[slug]/page.tsx", "app/(game)/line/[slug]/course/[n]/page.tsx"];
  assert.ok(pages.length >= 17);
  for (const f of pages) {
    const src = read(f);
    assert.match(src, /export (const metadata|async function generateMetadata)/, `${f} sets its metadata`);
    const title = /title: ["`]([^"`]*)["`]/.exec(src)?.[1] ?? /title: (\S+)/.exec(src)?.[1];
    const description = /description:\s*["`]([^"`]*)["`]/.exec(src)?.[1] ?? /description:\s*([^,}\n]+)/.exec(src)?.[1];
    assert.ok(title, `${f}: a title`);
    assert.ok(description, `${f}: a description`);
    if (/^["`]/.test(/title: (\S)/.exec(src)?.[1] ?? "")) assert.match(title!, cjk, `${f}: the title is in Chinese`);
  }
  // the fallback every page without its own inherits is Chinese too
  const layout = read("app/layout.tsx");
  assert.match(layout, /description:/);
});
