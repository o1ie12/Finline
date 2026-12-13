/**
 * Search basics (2026-12-10): one address per article, no dead-end page in
 * the sitemap, and structured data that agrees with the course outline.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sitemap from "@/app/sitemap";
import { courseOutline } from "@/lib/curriculum";
import { LINES } from "@/lib/lines";
import { pageMeta } from "@/lib/pageMeta";
import { courseData, lessonData, organizationData } from "@/lib/structuredData";

const read = (f: string) => readFileSync(f, "utf8");

test("sitemap: no query strings, every article at its clean address, no /partnerships", () => {
  const urls = sitemap().map((u) => u.url);
  assert.deepEqual(urls.filter((u) => u.includes("?")), []);
  assert.equal(new Set(urls).size, urls.length);
  const paths = urls.map((u) => new URL(u).pathname);
  for (const line of LINES) for (const n of line.stationModules) assert.ok(paths.includes(`/line/${line.slug}/course/${n}`), `${line.slug} ${n}`);
  assert.ok(!paths.includes("/partnerships"));
  assert.ok(!read("components/SiteFooter.tsx").includes("/partnerships"));
});

test("article pages: canonical through pageMeta, at the path without ?read=1", () => {
  const src = read("app/(game)/line/[slug]/course/[n]/page.tsx");
  assert.ok(src.includes("return pageMeta({") && src.includes("path: `/line/${slug}/course/${n}` })"));
});

test("share title: the brand appears once", () => {
  const count = (t: unknown) => String(t).split("錢途 Finline").length - 1;
  assert.equal(count(pageMeta({ title: "關於我們", description: "d", path: "/about" }).openGraph?.title), 1);
  assert.equal(count(pageMeta({ title: "x", description: "d", path: "/", shareTitle: "錢途 Finline | 從 16 歲開始" }).openGraph?.title), 1);
  assert.match(read("app/(site)/page.tsx"), /shareTitle: "錢途 Finline \|/);
});

test("structured data: a course's code, goals and time are the outline's own", () => {
  assert.equal(organizationData()["@type"], "EducationalOrganization");
  for (const line of LINES) {
    const o = courseOutline(line.slug);
    const d = courseData(o);
    assert.equal(d.courseCode, o.info.code);
    assert.deepEqual(d.teaches, o.info.objectives);
    assert.equal(d.timeRequired, `PT${o.totals.minutes}M`);
    assert.equal(d.provider["@id"], organizationData()["@id"]);
  }
  const l = lessonData({ slug: "zhiya", lineName: "職涯線", n: 1, title: "t", description: "d", minutes: 8 });
  assert.equal(l.isPartOf["@id"], courseData(courseOutline("zhiya"))["@id"]);
  assert.ok(!l.url.includes("?"));
});

test("llms.txt exists and links only to pages in the sitemap", () => {
  const paths = new Set(sitemap().map((u) => new URL(u.url).pathname));
  const links = [...read("public/llms.txt").matchAll(/\]\(https:\/\/www\.finlinetw\.org([^)]*)\)/g)].map((m) => m[1] || "/");
  assert.ok(links.length >= 5);
  for (const p of links) assert.ok(paths.has(p), p);
});
