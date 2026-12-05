/**
 * 人生 Phase 5: play the life at phone size through the real UI and report
 * where a player waits, reads too much or has a small target.
 *
 *   USE_DEV_STORE dev server with NEXT_PUBLIC_LIFE_MAIN=1 on BASE_URL, then
 *   PW_CHANNEL=chrome node scripts/life-playthrough.mjs [shotDir]
 *
 * It signs up a throwaway dev-store student, makes a character, and plays
 * every high-school month and the bridge by tapping the one main button and
 * the first choice that can be tapped. A chapter's station is a full lesson
 * of its own (played in 課程's tests); here the script marks the station
 * done in the dev store (.devstore.json) so the chapter can finish, and says
 * so in the log. Dev store only: it refuses to run against anything else.
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.argv[2] ?? null;
const STORE = new URL("../.devstore.json", import.meta.url);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const post = (path, body, cookie) =>
  fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });

const r = await post("/api/signup", { name: "試玩一小時", school: "本機測試", grade: "高二" });
const code = (await r.json()).access_code;
if (!code) throw new Error("signup failed: is the dev store on?");
// The newest student with this name is the one just signed up.
const student = JSON.parse(readFileSync(STORE, "utf8")).students.filter((s) => s.name === "試玩一小時").at(-1);
if (!student) throw new Error("no dev-store student: refusing to run against a real database");

function markStation(n) {
  const d = JSON.parse(readFileSync(STORE, "utf8"));
  if (d.module_progress.some((p) => p.student_id === student.id && p.module_number === n && p.completed_at)) return;
  d.module_progress.push({ id: randomUUID(), student_id: student.id, module_number: n, completed_at: new Date().toISOString(), quiz_score: 1, quiz_total: 1 });
  writeFileSync(STORE, JSON.stringify(d));
}

const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
await ctx.addCookies(["fs_access_code", "fs_signed_in"].map((name, i) => ({ name, value: i ? "1" : code, domain: "localhost", path: "/" })));
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

const log = [];
const small = new Map();
let taps = 0;
const t0 = Date.now();
const note = (s) => {
  const line = `${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`;
  log.push(line);
  console.log(line);
};

/** Interactive elements under 44 px on the current screen. */
async function auditTargets(screen) {
  const found = await page.evaluate(() =>
    [...document.querySelectorAll("a[href], button, input, select, [role=button]")]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !e.closest("[hidden]") && !e.closest("nextjs-portal");
      })
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), label: (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 24) };
      })
      .filter((x) => x.w < 44 || x.h < 44),
  );
  for (const f of found) small.set(`${screen}: ${f.label} (${f.w}×${f.h})`, true);
}

/** Tap and time until the network goes quiet. */
async function tap(locator, what) {
  const start = Date.now();
  await locator.click();
  taps++;
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(250);
  const ms = Date.now() - start;
  note(`tap  ${what}${ms > 1200 ? `  (waited ${ms} ms)` : ""}`);
}

async function shot(name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

// --- first run ---------------------------------------------------------------
await page.goto(BASE + "/life", { waitUntil: "networkidle" });
note(`open /life → ${new URL(page.url()).pathname}`);
const portraits = () =>
  page.waitForFunction(() => [...document.querySelectorAll("[data-character]")].every((e) => e.getAttribute("data-ready") === "1"), null, { timeout: 30_000 });
await portraits();
await page.waitForTimeout(500);
await auditTargets("first run 1");
await shot("01-first-run-character");
// The four people: two boys, two girls. Pick the second boy, then the second girl, and play as her.
await tap(page.locator("label", { hasText: "毛帽眼鏡" }), "character: 毛帽眼鏡");
await portraits();
await shot("01b-character-boy-2");
await tap(page.locator("label", { hasText: "長髮" }), "character: 長髮");
await portraits();
await shot("01c-character-girl-2");
await tap(page.getByRole("button", { name: "下一步" }), "下一步");
await auditTargets("first run 2");
await tap(page.getByRole("button", { name: "普通高中" }), "普通高中");
await shot("02-first-run-school");
await tap(page.getByRole("button", { name: "開始" }), "開始");
await page.waitForURL(/\/life\?welcome=1/);
await page.getByRole("dialog").waitFor();
await page.waitForTimeout(800);
await auditTargets("welcome");
await shot("03-welcome");
// The tour: seven steps, then its last button opens chapter 1.
for (let n = 2; n <= 8; n++) await tap(page.getByRole("dialog").getByRole("button", { name: "下一步" }), `tour: step ${n}`);
await shot("03b-tour-last");
await tap(page.getByRole("dialog").getByRole("button").last(), "tour: open chapter 1");
await page.waitForURL(/\/life\/chapter\//);

// --- the life ----------------------------------------------------------------
async function playChapter() {
  const key = decodeURIComponent(page.url().split("/life/chapter/")[1]);
  await page.waitForSelector("h1");
  note(`chapter ${key}`);
  await auditTargets("chapter");
  if (key === "qixin:1") await shot("04-chapter-questions");
  for (let round = 0; round < 3; round++) {
    const sets = page.locator("fieldset");
    const n = await sets.count();
    if (n && (await sets.nth(0).getByRole("button").first().isEnabled())) {
      for (let i = 0; i < n; i++) await tap(sets.nth(i).getByRole("button").first(), `answer q${i + 1}`);
      const send = page.getByRole("button", { name: /^送出/ });
      const last = ((await send.textContent()) ?? "").includes("完成");
      await tap(send, last ? "送出，完成這一段" : "送出");
      if (last) break;
      await page.getByRole("button", { name: /^(開始：.+|繼續)$/ }).first().waitFor();
      if (key === "qixin:1" && round === 0) await shot("05-chapter-reveal");
    }
    const cont = page.getByRole("button", { name: /^(開始：.+|繼續)$/ });
    if (await cont.count()) {
      const label = (await cont.first().textContent()) ?? "";
      if (label.startsWith("開始")) {
        // Playing the station itself is 課程's lesson; mark it done (dev store) and come back.
        const s0 = Date.now();
        await cont.first().click();
        taps++;
        await page.waitForURL(/\/station\//, { waitUntil: "commit" });
        await page.waitForSelector("main, [role=main], h1, h2", { timeout: 60_000 });
        note(`station page shown after ${Date.now() - s0} ms`);
        const n2 = Number(page.url().match(/station\/(\d+)/)[1]);
        note(`station ${n2} opened inside the life; marked done in the dev store`);
        if (key === "qixin:1") {
          await page.waitForTimeout(1500);
          await shot("06-station-in-life");
        }
        markStation(n2);
        await page.goto(BASE + "/life/chapter/" + encodeURIComponent(key), { waitUntil: "networkidle" });
        continue;
      }
      await tap(cont.first(), "繼續");
      continue;
    }
    const finish = page.getByRole("button", { name: /完成這一段/ });
    if (await finish.count()) {
      await tap(finish.first(), "完成這一段");
      break;
    }
  }
  if (key === "qixin:1") await shot("07-chapter-done");
  const back = page.getByRole("button", { name: "回到人生" });
  await back.waitFor({ timeout: 15_000 });
  await tap(back, "回到人生");
  await page.waitForURL(/\/life$/);
}

let guard = 0;
let shotMonth = false;
while (guard++ < 400) {
  if (page.url().includes("/life/chapter/")) {
    await playChapter();
    continue;
  }
  await page.waitForTimeout(300);
  const time = (await page.locator("header p").first().textContent().catch(() => "")) ?? "";
  const main = page.locator("[class*=mainBar] a, [class*=mainBar] button").first();
  const label = ((await main.textContent()) ?? "").trim();
  if (!shotMonth) {
    await auditTargets("home");
    await shot("08-home");
  }
  if (label === "下個月" && (await main.getAttribute("href")) === "/turn") {
    note(`adult life reached at ${time}: stop (the adult month is the existing /turn screen)`);
    break;
  }
  // A moment that opened on its own (a birthday) comes first.
  if (!(await page.getByRole("dialog").count())) {
    await tap(main, `${time} main: ${label}`);
    if (page.url().includes("/life/chapter/")) continue;
  } else note(`${time} a moment opened on its own`);
  // A moment is open: tap through it.
  for (let step = 0; step < 6; step++) {
    const dialog = page.getByRole("dialog");
    if (!(await dialog.count())) break;
    if (!shotMonth) {
      await auditTargets("moment");
      await shot(`09-moment-${step}`);
    }
    const choices = dialog.getByRole("button").filter({ hasNotText: /如果當初|關閉/ });
    const n = await choices.count();
    let picked = null;
    for (let i = 0; i < n; i++) {
      const b = choices.nth(i);
      if (await b.isEnabled()) {
        picked = b;
        break;
      }
    }
    if (!picked) break;
    if (label === "選一條路" && step === 0) await shot("10-bridge-choice");
    await tap(picked, `  choose: ${((await picked.textContent()) ?? "").trim().slice(0, 18)}`);
  }
  shotMonth = true;
}

await shot("11-adult-ready");
// The other main screens: the adult month, 練習 and 課程.
for (const [path, name] of [["/turn", "12-adult-month"], ["/practice", "13-practice"], ["/map", "14-courses"]]) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await auditTargets(path);
  await shot(name);
  note(`open ${path}`);
}
await browser.close();
const minutes = ((Date.now() - t0) / 60000).toFixed(1);
console.log(`\n${taps} taps in ${minutes} min, ${errors.length} page errors`);
console.log(`targets under 44 px:\n  ${[...small.keys()].join("\n  ") || "none"}`);
for (const e of errors.slice(0, 5)) console.log("  ERROR", e);
if (SHOTS) writeFileSync(`${SHOTS}/playthrough-log.txt`, log.join("\n") + `\n\n${taps} taps in ${minutes} min\nsmall targets:\n${[...small.keys()].join("\n")}\n`);
