/**
 * Master fix spec, Phase A (2026-12-06): the rules A3 and A4 set that no
 * other test file holds. A1 is in payroll.test.ts and lifeStory.test.ts;
 * D12 in curriculum.test.ts; D16 in teachers.test.ts; A4.5 in
 * lifeCharacter.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sitemap from "@/app/sitemap";
import { activeTab } from "@/lib/activeTab";

const ROOT = join(__dirname, "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("A3.7: the tab a page belongs to", () => {
  const tabs = ["/life", "/map", "/practice", "/groups", "/settings"];
  assert.equal(activeTab("/line/zhiya/simulation", "?practice=1", tabs), "/practice");
  assert.equal(activeTab("/line/zhiya/simulation", "", tabs), "/map");
  assert.equal(activeTab("/transfer", "", tabs), "/map");
  assert.equal(activeTab("/join/abc", "", tabs), "/groups");
  assert.equal(activeTab("/life", "", tabs), "/life");
  assert.equal(activeTab("/practice/x", "", tabs), "/practice");
});

test("A3.9: the 「為什麼會這樣選」 card after a simulation waits for a finished run", () => {
  const page = read("app/(game)/line/[slug]/simulation/page.tsx");
  const at = page.indexOf("<RevealCard bias={wrap.reveal.bias}");
  assert.ok(at > 0);
  assert.ok(page.lastIndexOf("<AfterSimRun", at) > page.lastIndexOf("</AfterSimRun>", at), "RevealCard sits inside AfterSimRun");
  const run = read("components/sims/useSimRun.ts");
  assert.match(run, /markSimRun\(lineSlug, true\)/);
  assert.match(run, /function reset\(\) \{[\s\S]*?markSimRun\(lineSlug, false\)/);
});

test("D11: stamp points are shown nowhere", () => {
  for (const f of ["components/mrt/StampReveal.tsx", "components/Passport.tsx", "components/RouteNetworkView.tsx", "app/(game)/passport/page.tsx", "app/(app)/(tabs)/status/page.tsx"]) {
    const src = code(f);
    assert.doesNotMatch(src, /pointsAwarded|pointsTotal|points_total|點數|\} 點/, f);
  }
  for (const f of readdirSync(join(ROOT, "components/sims"))) {
    if (f.endsWith(".tsx")) assert.doesNotMatch(code(`components/sims/${f}`), /pointsAwarded=/, f);
  }
});

test("D15: the class life screen names the top 3 only, and the host can hide places", () => {
  const src = read("components/classLife/ClassLifeHost.tsx");
  assert.match(src, /const TOP_PLACES = 3;/);
  assert.match(src, /standings\.slice\(0, TOP_PLACES\)\.map/);
  assert.match(src, /隱藏排名/);
  assert.match(src, /useState\(false\)/);
  // Everyone after the top 3 is listed by name, without a place or a score.
  const rest = src.slice(src.indexOf("unplaced(board.standings, hideRank).map"));
  assert.doesNotMatch(rest.slice(0, 300), /rank|health/);
});

test("A4.4: terms and privacy carry the review note and the under-18 rule, and privacy says where data lives", () => {
  for (const f of ["app/(site)/terms/page.tsx", "app/(site)/privacy/page.tsx"]) {
    const src = read(f);
    assert.ok(src.includes("本頁為一般說明，正式版本將經法律專業人士審閱。"), f);
    assert.ok(src.includes("未滿 18 歲的使用者，請在家長或老師知情的情況下使用錢途。老師在課堂上使用錢途時，請告知學生的家長。"), f);
    assert.doesNotMatch(src, /13 歲/, f);
  }
  const privacy = read("app/(site)/privacy/page.tsx");
  for (const s of ["台灣以外", "直到您要求刪除為止", "Anthropic", "Google"]) assert.ok(privacy.includes(s), s);
});

test("A4.6: the sitemap has no clock in it", () => {
  const a = JSON.stringify(sitemap());
  const b = JSON.stringify(sitemap());
  assert.equal(a, b);
  const dated = sitemap().filter((u) => u.lastModified).map((u) => new URL(u.url).pathname);
  assert.deepEqual(dated.sort(), ["/privacy", "/terms"]);
});

test("A4.7: reduced motion is set once, in the root layout", () => {
  assert.match(read("app/layout.tsx"), /<MotionRoot>/);
  assert.match(read("components/MotionRoot.tsx"), /reducedMotion="user"/);
  assert.doesNotMatch(code("components/life/ui/LifeShell.tsx"), /MotionConfig/);
});

test("A2: the sample question's documents, grouped by job", async () => {
  const { jobGroups } = await import("@/lib/jobGroups");
  type M = Parameters<typeof jobGroups>[0][number];
  const doc = (kind: string, id: string) => ({ kind, id }) as unknown as M;
  const [slipA, billsA, slipB, billsB] = [doc("payslip", "a"), doc("bills", "a2"), doc("payslip", "b"), doc("bills", "b2")];
  assert.deepEqual(jobGroups([slipA, billsA, slipB, billsB]), [[slipA, billsA], [slipB, billsB]]);
  // One slip, or none: one group with everything, no tabs.
  assert.deepEqual(jobGroups([slipA, billsA]), [[slipA, billsA]]);
  assert.deepEqual(jobGroups([billsA, slipA, slipB]), [[billsA, slipA, slipB]]);
});
