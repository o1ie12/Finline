/**
 * The care session end to end at 375px (docs/care-pilot.md 8): host a care
 * session, join with a code and a nickname, the first round, four games,
 * a refresh in the middle of game 2, the second round, the result; rejoin
 * with the same nickname; the 社工 view hides averages under five.
 * Screenshots go to docs/archive/care/phase-2/ when SHOTS=1.
 *
 *   USE_DEV_STORE=1 SUPABASE_URL= SUPABASE_SERVICE_ROLE_KEY= NEXT_PUBLIC_CARE_PILOT=1 CARE_HOSTS=walk@example.test npx next dev -p 3210
 *   BASE_URL=http://localhost:3210 node tests/e2e/care-e.mjs
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("local dev server only");
const SHOTS = process.env.SHOTS === "1" ? "docs/archive/care/phase-2" : null;
const PARENT = ["爸媽", "媽媽", "爸爸", "父母", "家人"];
const BANNED = ["安置", "孤兒", "弱勢", "院童", "機構"];

const browser = await chromium.launch({ channel: "chrome", headless: true });
let shot = 0;
async function snap(page, name) {
  const text = await page.locator("body").innerText();
  for (const w of [...PARENT, ...BANNED]) assert.ok(!text.includes(w), `${name}: shows ${w}`);
  // Nothing under 14px that a player reads.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("main *, .care-bottom *, button")]
      .filter((el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 14)
      .map((el) => el.textContent.trim().slice(0, 20)),
  );
  assert.deepEqual(small, [], `${name}: text under 14px`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(++shot).padStart(2, "0")}-${name}.png`, fullPage: true });
}
const click = (page, name) => page.getByRole("button", { name, exact: true }).click();

// The host: an account, then a 自立準備 session.
const res = await fetch(BASE + "/api/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "場次走查", school: "自動測試", grade: "高二" }) });
assert.ok(res.ok, `signup ${res.status}`);
const access = (await res.json()).access_code;
const hostCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
await hostCtx.addCookies(["fs_access_code", "fs_signed_in"].map((n, i) => ({ name: n, value: i ? "1" : access, domain: "localhost", path: "/" })));
const host = await hostCtx.newPage();
// Not on CARE_HOSTS yet: the page says so and offers no form.
await host.goto(BASE + "/session/host");
await host.getByText("這個帳號不能開場次").waitFor();
// The dev store is the server's file in this folder: give the account the
// listed Google email, as a host who signed in with Google would have.
const STORE = path.join(process.cwd(), ".devstore.json");
const store = JSON.parse(fs.readFileSync(STORE, "utf8"));
const me = store.students.filter((s) => s.name === "場次走查").at(-1);
assert.ok(me, "the host account in the dev store");
me.google_email = "walk@example.test";
fs.writeFileSync(STORE, JSON.stringify(store));
await host.goto(BASE + "/session/host");
const robots = await host.locator('meta[name="robots"]').getAttribute("content");
assert.match(robots, /noindex/);
await click(host, "自立準備");
await snap(host, "host-form");
await click(host, "開始場次");
const code = (await host.locator("[aria-label^='代碼']").innerText()).trim();
assert.match(code, /^[A-Z2-9]{6}$/);
await snap(host, "host-code");

// A player at 375px.
const t0 = Date.now();
const kid = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
const p = await kid.newPage();
await p.goto(BASE + "/s");
await p.getByLabel("代碼").fill(code);
await snap(p, "join-code");
await click(p, "下一步");
await p.getByLabel("暱稱").fill("走查");
await snap(p, "join-nickname");
await click(p, "開始");

// First round: no feedback; answer the first option each time.
for (let i = 0; i < 5; i++) {
  await p.getByText(`開始前・第 ${i + 1} 題，共 5 題`).waitFor();
  if (i === 0) await snap(p, "pre-question");
  await p.locator("main button").first().click();
}

// 1. 詐騙: six messages.
await p.getByText("1 / 4").waitFor();
for (let i = 0; i < 6; i++) {
  await p.getByText(`訊息 ${i + 1} / 6`).waitFor();
  if (i === 0) await snap(p, "fraud-message");
  if (i === 0) {
    await click(p, "這是什麼意思？");
    await snap(p, "fraud-help");
  }
  await click(p, i % 2 ? "一般訊息" : "是詐騙");
  if (i === 1) await snap(p, "fraud-feedback");
  await click(p, "繼續");
}
await snap(p, "between-fraud");
await click(p, "下一個");

// 2. 薪資單, with a refresh in the middle.
await p.getByText("2 / 4").waitFor();
await snap(p, "payslip-guess");
await p.reload();
await p.getByText("2 / 4").waitFor();
await p.getByText("你覺得這個月真的會拿到多少？").waitFor();
await p.locator("main button").nth(1).click();
await snap(p, "payslip-result");
await click(p, "繼續");
await click(p, "下一個");

// 3. 租約.
await p.getByText("3 / 4").waitFor();
await p.locator("main button", { hasText: "押金" }).click();
await snap(p, "lease-pick");
await click(p, "就是這一條");
await snap(p, "lease-result");
await click(p, "繼續");
await click(p, "下一個");

// 4. 第一個月.
await p.getByText("4 / 4").waitFor();
await snap(p, "month-payday");
await click(p, "繼續");
await snap(p, "month-phone");
await click(p, "399 就好");
await click(p, "繼續");
await click(p, "繼續");
await snap(p, "month-job");
await click(p, "去打工");
await click(p, "繼續");
await snap(p, "month-summary");
await click(p, "繼續");
await snap(p, "between-month");
await click(p, "下一個");

// Second round: the answer after each.
for (let i = 0; i < 5; i++) {
  await p.getByText(`結束前・第 ${i + 1} 題，共 5 題`).waitFor();
  await p.locator("main button").first().click();
  if (i === 0) await snap(p, "post-answer");
  await click(p, "繼續");
}
await p.getByText("做完了").waitFor();
const end = await p.locator("main").innerText();
assert.match(end, /你答對的題數：開始 \d 題 → 結束 \d 題/);
await snap(p, "end");
const minutes = (Date.now() - t0) / 60000;

// Rejoin on another device with the same nickname.
const other = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
await other.goto(BASE + "/s");
await other.getByLabel("代碼").fill(code);
await click(other, "下一步");
await other.getByLabel("暱稱").fill("走查");
await click(other, "開始");
await other.getByText("這個暱稱已經有人用了。是你嗎？").waitFor();
await snap(other, "nickname-taken");
await click(other, "是我，繼續");
await other.getByText("做完了").waitFor();

// The 社工 view: one player, so no averages.
await host.goto(`${BASE}/session/${code}/view`);
await host.getByText("每一題答對的比例").waitFor();
const view = await host.locator("main").innerText();
assert.match(view, /少於 5 人時不顯示平均/);
assert.ok(!view.includes("走查"), "the view shows a nickname");
await snap(host, "view");
await host.goto(BASE + "/session/guide");
await snap(host, "guide");

await browser.close();
console.log(`CARE_E2E_OK in ${minutes.toFixed(1)} min (automated)`);
