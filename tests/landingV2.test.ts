/**
 * Landing v2, the motion landing (spec 2026-12-13, section 11): the pure
 * motion math, the playtests' figures, and the placeholder gate.
 *
 * Run: npx tsx --test tests/landingV2.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { cameraZ, cupTotal, offerStep, phoneTotal, plateau, stopZ } from "@/components/landingV2/motion/plateau";
import { LEASE_CLAUSES, LEASE_RENT, MOMENTS, OFFER_STEPS, walletAfterSave } from "@/components/landingV2/data";
import { payslipFor } from "@/lib/payroll/payslip";
import { ALLOWANCE, PROLOGUE_START_BANK, PROLOGUE_START_CASH } from "@/lib/lifeGame/prologueCards";
import { saveAmount } from "@/lib/lifeGame/story";
import { SOURCES } from "@/content/sources";

const ROOT = path.resolve(__dirname, "..");
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test("plateau holds still at both ends and moves in the middle", () => {
  near(plateau(0), 0);
  near(plateau(0.28), 0);
  near(plateau(0.5), 0.5);
  near(plateau(0.72), 1);
  near(plateau(1), 1);
  assert.ok(plateau(0.4) < plateau(0.6));
});

test("cameraZ rests on each stop and ends on the last one", () => {
  const n = MOMENTS.length;
  const d = 4.2;
  // The intro starts 7 units behind the first stop and lands on it.
  near(cameraZ(0, n, d), stopZ(0, d) + 7);
  near(cameraZ(0.6 / n, n, d), stopZ(0, d));
  // Segment k runs from stop k-1 to stop k, holding at both ends.
  for (let k = 1; k < n; k++) {
    near(cameraZ((k + 0.1) / n, n, d), stopZ(k - 1, d));
    near(cameraZ((k + 0.9) / n, n, d), stopZ(k, d));
  }
  near(cameraZ(1, n, d), stopZ(n - 1, d));
});

test("offerStep: 0 at the start, the top bid from 0.715 on", () => {
  assert.equal(offerStep(0), 0);
  assert.equal(offerStep(0.17), 0);
  assert.equal(offerStep(0.18), 1);
  assert.equal(offerStep(0.714), 3);
  assert.equal(offerStep(0.715), 4);
  assert.equal(offerStep(1), 4);
  assert.equal(OFFER_STEPS.length, 5);
});

test("cup math: price × cups × 52 weeks × years", () => {
  assert.equal(cupTotal(65, 7, 22), 65 * 7 * 52 * 6);
  assert.equal(cupTotal(65, 7, 30), 65 * 7 * 52 * 14);
  assert.equal(cupTotal(65, 7, 16), 0);
});

test("the $0 phone: 65,964 against 44,364, 21,600 apart", () => {
  assert.equal(phoneTotal(999, 0), 35_964 + 0);
  assert.equal(phoneTotal(0, 30_000) + 999 * 36 - 999 * 36, 30_000);
  const zeroDollar = 999 * 36 + 30_000;
  const buyOwn = 399 * 36 + 30_000;
  assert.equal(zeroDollar, 65_964);
  assert.equal(buyOwn, 44_364);
  assert.equal(zeroDollar - buyOwn, 21_600);
  assert.equal(phoneTotal(999), 65_964);
  assert.equal(phoneTotal(399), 44_364);
});

test("the taxed figure: 8,200 a month part-time, labor 288, net 7,912 (2027 rules)", () => {
  const slip = payslipFor(205 * 40, { partTime: true, healthWithParents: true, on: "2027-01-01" });
  assert.equal(slip.gross, 8_200);
  assert.equal(slip.labor, 288);
  assert.equal(slip.health, 0);
  assert.equal(slip.net, 7_912);
  assert.ok(SOURCES.laborPremium.url.startsWith("https://www.bli.gov.tw/"));
});

test("the first month's wallet follows the prologue's own saving rule", () => {
  for (const choice of ["most", "some", "none"] as const) {
    const w = walletAfterSave(choice);
    assert.equal(w.saved, saveAmount(ALLOWANCE, choice));
    assert.equal(w.cash + w.bank, PROLOGUE_START_CASH + PROLOGUE_START_BANK + ALLOWANCE, "money is moved, not made");
  }
  assert.equal(walletAfterSave("none").bank, PROLOGUE_START_BANK);
});

test("the lease: one bad clause, a deposit over two months' rent", () => {
  const bad = LEASE_CLAUSES.filter((c) => c.bad);
  assert.equal(bad.length, 1);
  assert.ok(bad[0].text.includes((LEASE_RENT * 3).toLocaleString("en-US")));
  assert.ok(SOURCES.leaseDeposit.url.includes("law.moj.gov.tw"));
});

// ── The placeholder gate (spec 6.8): placeholder quotes never reach production.

function flagsUnder(env: Record<string, string>) {
  const code = `import("${path.join(ROOT, "lib/flags.ts")}").then(f => console.log(JSON.stringify({ v: f.SHOW_PLACEHOLDER_VOICES })))`;
  const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), "-e", code], {
    cwd: ROOT,
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", NODE_ENV: "test", ...env } as NodeJS.ProcessEnv,
  });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout.trim().split("\n").pop() ?? "{}") as { v: boolean };
}

test("placeholder voices are off in production even when asked for", () => {
  assert.equal(flagsUnder({ NEXT_PUBLIC_VOICES_PLACEHOLDERS: "1", VERCEL_ENV: "production" }).v, false);
  assert.equal(flagsUnder({ VERCEL_ENV: "production" }).v, false);
  assert.equal(flagsUnder({}).v, false, "off unless asked for");
  assert.equal(flagsUnder({ NEXT_PUBLIC_VOICES_PLACEHOLDERS: "1", VERCEL_ENV: "preview" }).v, true);
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test("[placeholder] text is rendered only by Voices, and Voices only behind the gate", () => {
  const dir = path.join(ROOT, "components/landingV2");
  const holders = walk(dir).filter((f) => readFileSync(f, "utf8").includes("[placeholder]"));
  assert.deepEqual(
    holders.map((f) => path.relative(ROOT, f)),
    ["components/landingV2/sections/Voices.tsx"],
  );
  const shell = readFileSync(path.join(dir, "LandingV2.tsx"), "utf8");
  const uses = shell.match(/<Voices\b[^>]*\/>/g) ?? [];
  assert.equal(uses.length, 1);
  assert.match(shell, /\{voices \? <Voices \/> : null\}/);
  const page = readFileSync(path.join(ROOT, "app/(site)/page.tsx"), "utf8");
  assert.match(page, /voices=\{SHOW_PLACEHOLDER_VOICES\}/);
  // Nothing else imports the section or the placeholder quotes.
  const importers = walk(path.join(ROOT, "components"))
    .concat(walk(path.join(ROOT, "app")))
    .filter((f) => /\.(t|j)sx?$/.test(f) && !f.endsWith("Voices.tsx"))
    .filter((f) => /sections\/Voices"|PLACEHOLDER_VOICES/.test(readFileSync(f, "utf8")));
  assert.deepEqual(
    importers.map((f) => path.relative(ROOT, f)).sort(),
    ["app/(site)/page.tsx", "components/landingV2/LandingV2.tsx", "components/landingV2/data.ts"],
  );
});

test("every landing figure with a source cites one that exists", () => {
  for (const id of ["youthFraudSuspects", "leaseDeposit", "laborPremium"] as const) {
    assert.ok(SOURCES[id], id);
    assert.ok(SOURCES[id].url.startsWith("https://"), id);
  }
});

test("every class the landing's components use exists in its stylesheet", () => {
  // A CSS module returns undefined for a missing class; a query on
  // `.undefined` then throws inside a scroll callback.
  const css = readFileSync(path.join(ROOT, "components/landingV2/landingV2.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const defined = new Set([...css.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]));
  const missing: string[] = [];
  for (const f of walk(path.join(ROOT, "components/landingV2")).filter((f) => f.endsWith(".tsx"))) {
    for (const m of readFileSync(f, "utf8").matchAll(/\bs\.([A-Za-z_]\w*)/g)) if (!defined.has(m[1])) missing.push(`${path.basename(f)}: ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});
