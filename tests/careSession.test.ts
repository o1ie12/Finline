/**
 * The care pilot's session (docs/care-pilot.md 4 to 6, tests in 8): the
 * words a care player can see, the five questions, the games' numbers, the
 * 社工's averages, what is stored, the flag and noindex.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { CARE_BANNED, PARENT_WORDS } from "@/lib/audience";
import { ASK, BETWEEN, COPY, HELP, endScore } from "@/lib/care/copy";
import { firstMonth, monthSummary } from "@/lib/care/firstMonth";
import { GUIDE, GUIDE_MINUTES } from "@/lib/care/guide";
import { canHostCare, careHostList } from "@/lib/care/hosts";
import { careSlip } from "@/lib/care/payslip";
import {
  CHECK_COUNT,
  FRAUD_IDS,
  LEASE_BAD,
  MIN_FOR_AVERAGES,
  checkQuestions,
  cleanAnswers,
  cleanNickname,
  correctCount,
  fraudCards,
  leaseClauses,
  sameNickname,
  summarize,
} from "@/lib/care/session";
import { PRE_POST_QUESTIONS } from "@/lib/prePostQuestions";
import { ALLOWANCE, PART_TIME, PROLOGUE_START_CASH, partTimeHourly } from "@/lib/lifeGame/prologueCards";
import { payslipFor } from "@/lib/payroll/payslip";
import { minimumWage } from "@/lib/payroll/brackets";

const ROOT = path.resolve(__dirname, "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const ON = new Date("2027-01-21T10:00:00+08:00");

/** Every string a care player can be shown in the session, collected from the data. */
function careText(): string[] {
  const out: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === "object") Object.values(v).forEach(add);
  };
  add(checkQuestions("care"));
  add(fraudCards("care").map(({ isScam: _i, id: _id, ...rest }) => rest));
  add(leaseClauses().map((c) => [c.text, c.explain]));
  add(firstMonth("care", ON));
  add(monthSummary({ phonePlan: "plus" }).text);
  add(careSlip(ON).result);
  add([HELP, ASK, BETWEEN, Object.values(COPY).filter((v) => typeof v === "string"), COPY.checkKicker("pre", 1, 5), endScore(2, 4)]);
  return out;
}

test("care session: no word a player sees assumes parents or names the situation", () => {
  const text = careText().join("\n");
  for (const w of PARENT_WORDS) assert.ok(!text.includes(w), `care session shows ${w}`);
  for (const w of CARE_BANNED) assert.ok(!text.includes(w), `care session shows ${w}`);
  // The guide is read by the 社工, and is public: it names nothing either.
  const guide = JSON.stringify(GUIDE);
  for (const w of CARE_BANNED) assert.ok(!guide.includes(w), `guide shows ${w}`);
});

test("care session: the care lines are the ones the session shows", () => {
  const cards = fraudCards("care");
  assert.match(cards.find((c) => c.id === "c21")!.text, /不能告訴任何人/);
  assert.equal(cards.find((c) => c.id === "c7")!.sender, "室友");
  const [phone, job] = firstMonth("care", ON);
  assert.match(phone.body, /^生輔老師說：手機月租/);
  assert.match(job.body, /要法定代理人簽同意書/);
  assert.match(job.body, new RegExp(`NT\\$${partTimeHourly(ON)}`));
  assert.ok(checkQuestions("care")[0].options.includes("先打電話跟信任的大人確認"));
});

test("care session: the default audience reads the original lines", () => {
  const qs = checkQuestions("default");
  for (const q of qs) {
    const orig = Object.values(PRE_POST_QUESTIONS).flat().find((x) => x.id === q.id)!;
    assert.deepEqual(q, { id: orig.id, q: orig.q, options: orig.options, answer: orig.answer, explain: orig.explain });
  }
  assert.match(firstMonth("default", ON)[0].body, /^爸媽說/);
  assert.equal(fraudCards("default").find((c) => c.id === "c7")!.sender, "家人");
});

test("care session: five questions, one per game plus 人頭帳戶", () => {
  assert.equal(CHECK_COUNT, 5);
  assert.ok(checkQuestions("care").some((q) => q.q.includes("人頭帳戶")));
  const right = checkQuestions("default").map((q) => q.answer);
  assert.equal(correctCount(right), 5);
  assert.equal(correctCount(right.map(() => -1)), 0);
  assert.deepEqual(cleanAnswers(right), right);
  assert.equal(cleanAnswers(right.slice(0, 4)), null);
  assert.equal(cleanAnswers([...right.slice(0, 4), 9]), null);
  assert.equal(cleanAnswers([...right.slice(0, 4), "1"]), null);
});

test("care session: the scam set is six cards with c8 and c21, three of each kind", () => {
  const cards = fraudCards("care");
  assert.equal(cards.length, 6);
  assert.deepEqual(cards.map((c) => c.id), [...FRAUD_IDS]);
  assert.ok(FRAUD_IDS.includes("c8") && FRAUD_IDS.includes("c21"));
  assert.equal(cards.filter((c) => c.isScam).length, 3);
});

test("care session: the lease has one bad clause, the 押金 one", () => {
  const c = leaseClauses();
  assert.deepEqual(c.filter((x) => x.isBad).map((x) => x.id), [LEASE_BAD]);
  assert.match(c.find((x) => x.id === LEASE_BAD)!.explain, /押金不得超過 2 個月租金/);
});

test("care session: the pay slip's numbers come from payslipFor at the minimum wage", () => {
  const slip = careSlip(ON);
  const gross = minimumWage(ON).monthly;
  const p = payslipFor(gross, { on: slip.month });
  assert.equal(slip.month, "2027/01");
  assert.equal(slip.gross, gross);
  assert.equal(slip.net, p.net);
  assert.equal(slip.labor + slip.health, gross - p.net);
  assert.deepEqual(slip.choices, [...slip.choices].sort((a, b) => a - b));
  assert.ok(slip.choices.includes(slip.net) && slip.choices[0] > 0);
});

test("care session: the first month uses the prologue's own numbers", () => {
  const sum = monthSummary({ phonePlan: "basic", partTimeOffer: "take" });
  assert.equal(sum.cash, PROLOGUE_START_CASH + 2 * ALLOWANCE - 2 * 399);
  assert.match(firstMonth("care", ON)[1].choices.find((c) => c.id === "take")!.result, new RegExp(`${PART_TIME.hoursPerMonth} 小時`));
});

test("care session: nicknames are 1 to 8 characters, filtered, and matched without case", () => {
  assert.deepEqual(cleanNickname("  小魚 "), { ok: true, nickname: "小魚" });
  assert.equal(cleanNickname("").ok, false);
  assert.equal(cleanNickname("一二三四五六七八九").ok, false);
  assert.equal(cleanNickname("一二三四五六七八").ok, true);
  assert.ok(sameNickname("Ann", "ann "));
});

test("care session: the 社工 view hides averages under five players", () => {
  const rows = Array.from({ length: MIN_FOR_AVERAGES - 1 }, () => ({ step: "end" as const, pre: [0, 0, 0, 0, 0], post: [0, 0, 0, 0, 0] }));
  assert.equal(summarize(rows, []).averagesHidden, true);
  assert.equal(summarize(rows, []).preMean, null);
  assert.equal(summarize([...rows, rows[0]], []).averagesHidden, false);
});

test("care session: the guide's minutes fit the 25-minute target", () => {
  assert.ok(GUIDE_MINUTES <= 25, `${GUIDE_MINUTES} minutes`);
  assert.match(read("docs/session-guide.md"), new RegExp(`大約 ${GUIDE_MINUTES} 分鐘`));
});

test("care session: flag, noindex, no links in, no QR, no free text", () => {
  const layout = read("app/(care)/layout.tsx");
  assert.match(layout, /if \(!CARE_PILOT\) notFound\(\)/);
  assert.match(layout, /index: false/);
  for (const r of ["host", "join", "me", "progress", "help", "view", "end"]) assert.match(read(`app/api/care/${r}/route.ts`), /careOff\(\)/, r);
  // Nothing outside the session links to it (5).
  const linked: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && !p.startsWith("app/(care)") && !p.startsWith("components/care") && !p.startsWith("app/api/care")) {
        if (/["'`]\/(s|session\/(host|guide))["'`?/]/.test(fs.readFileSync(path.join(ROOT, p), "utf8"))) linked.push(p);
      }
    }
  };
  for (const d of ["app", "components"]) walk(d);
  assert.deepEqual(linked, []);
  const ui = ["components/care/CareSession.tsx", "components/care/HostForm.tsx", "components/care/SessionView.tsx"].map(read).join("\n");
  assert.doesNotMatch(ui, /qrcode|QRCode/i);
  // The only text box a player gets is the code and the nickname.
  assert.equal((read("components/care/CareSession.tsx").match(/<input/g) ?? []).length, 2);
  assert.doesNotMatch(read("components/care/CareSession.tsx"), /<textarea/);
  // No animation library on the session's own screens (4.5).
  assert.doesNotMatch(ui, /motion\/react|@rive-app|three/);
});

test("care session: migration-38 is written, with its down and cleanup, and stores the 4.4 fields only", () => {
  const up = read("supabase/migration-38-care-sessions.sql");
  const down = read("supabase/migration-38-care-sessions-down.sql");
  assert.match(up, /NOT APPLIED/);
  for (const t of ["care_sessions", "care_players", "care_help_taps"]) {
    assert.match(up, new RegExp(`create table if not exists public\\.${t}`));
    assert.match(up, new RegExp(`alter table public\\.${t} enable row level security`));
    assert.match(down, new RegExp(`drop table if exists public\\.${t}`));
  }
  assert.match(up, /delete_old_care_sessions/);
  const players = up.slice(up.indexOf("public.care_players ("), up.indexOf(");", up.indexOf("public.care_players (")));
  const cols = [...players.matchAll(/^\s{2}([a-z_]+)\s/gm)].map((m) => m[1]);
  assert.deepEqual(cols, ["id", "session_id", "nickname", "pre", "post", "step", "joined_at", "updated_at", "finished_at"]);
});

test("care session: storage on the dev store", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "care-flow-"));
  try {
    fs.mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    fs.writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    fs.writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/careSessionFlow.ts")], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, NODE_PATH: path.join(dir, "node_modules"), NODE_ENV: "test", USE_DEV_STORE: "1", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", TSX_TSCONFIG_PATH: path.join(ROOT, "tsconfig.json") },
      timeout: 120_000,
    });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /CARE_SESSION_FLOW_OK/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("hosting: only a Google email on CARE_HOSTS opens a session, and an empty list lets nobody", () => {
  const list = " Host@Example.test, other@example.test\nthird@example.test ,not-an-email";
  assert.deepEqual([...careHostList(list)].sort(), ["host@example.test", "other@example.test", "third@example.test"]);
  assert.equal(canHostCare({ google_email: "host@example.test" }, list), true);
  assert.equal(canHostCare({ google_email: "HOST@example.test " }, list), true);
  assert.equal(canHostCare({ google_email: "stranger@example.test" }, list), false);
  assert.equal(canHostCare({ google_email: null }, list), false, "a code-only account has no email");
  assert.equal(canHostCare(null, list), false);
  for (const empty of [undefined, "", "  ", ","]) assert.equal(canHostCare({ google_email: "host@example.test" }, empty), false);
  assert.equal(canHostCare({ google_email: "not-an-email" }, list), false);
});

test("hosting: the host route and page both check CARE_HOSTS", () => {
  const route = fs.readFileSync("app/api/care/host/route.ts", "utf8");
  assert.match(route, /if \(!canHostCare\(host\)\) return NextResponse\.json\(\{ error: "not_host"/);
  assert.ok(route.indexOf("canHostCare(host)") < route.indexOf("openSession("), "checked before a session opens");
  assert.match(fs.readFileSync("app/(care)/session/host/page.tsx", "utf8"), /canHostCare\(student\)/);
});
