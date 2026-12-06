/**
 * 人生 for a guest (first ten minutes, Phase 1): the first two months are
 * played with no account, from a list of choices the server replays, and
 * the list is played again into the account at sign-up
 * (lib/lifeGame/guest.ts, lib/lifeGame/lifeServer.ts claimGuestLife).
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { DEFAULT_AVATAR } from "@/lib/avatar";
import { decodeGuest, encodeGuest, GUEST_MAX_ACTIONS, guestCanAct, replayGuest } from "@/lib/lifeGame/guest";
import { newGame } from "@/lib/lifeGame/engine";
import { lifeView } from "@/lib/lifeGame/lifeView";
import { ALLOWANCE } from "@/lib/lifeGame/prologueCards";
import type { StoryAction } from "@/lib/lifeGame/story";

const ROOT = path.resolve(__dirname, "..");
const CTX = { completed: new Set<string>(), profile: {}, studentLoanMonthly: null, goal: null };

/** Month 0 and month 1, as a guest plays them. */
const TWO_MONTHS: StoryAction[] = [
  { type: "onboard", school: { track: "general", dept: null } },
  { type: "payday", save: "some" },
  { type: "card", option: "basic" },
  { type: "endMonth" },
  { type: "payday", save: "most" },
  { type: "card", option: "take" },
  { type: "endMonth" },
];

test("a guest plays month 0 with no account: allowance, save first, the phone message, the summary", () => {
  const r = replayGuest(TWO_MONTHS.slice(0, 3), { seed: 1 });
  assert.ok(r.ok);
  const p = r.story.prologue!;
  assert.equal(p.month, 0);
  assert.equal(p.phase, "summary");
  assert.equal(p.income, ALLOWANCE);
  assert.equal(p.saved, 900);
  assert.equal(p.monthly.phone, 399);
  assert.ok(p.result);
  // The view a guest sees: the summary, and no chapter yet (Phase C: it comes after the summary).
  const state = { ...newGame(1, CTX), story: r.story };
  const v = lifeView(state, CTX, r.story, { guest: true });
  assert.equal(v.main.kind, "summary");
  assert.equal(v.phone.find((n) => n.id.startsWith("ch:")), undefined);
  // After the summary the first chapter waits on the phone for after sign-up (D3), and month 1 goes on.
  const ended = replayGuest(TWO_MONTHS.slice(0, 4), { seed: 1 });
  assert.ok(ended.ok);
  const v1 = lifeView({ ...newGame(1, CTX), story: ended.story }, CTX, ended.story, { guest: true });
  assert.equal(v1.main.kind, "payday");
  const ch = v1.phone.find((n) => n.id === "ch:qixin:1");
  assert.ok(ch, "the first chapter waits on the phone");
  assert.equal(ch.href, "/signup?next=/life");
  assert.equal(ch.body, "存下這個人生之後開始。");
});

test("a guest plays two months, then the life asks to be saved", () => {
  const r = replayGuest(TWO_MONTHS, { seed: 1 });
  assert.ok(r.ok);
  assert.equal(r.story.prologue!.month, 2);
  assert.equal(guestCanAct(r.story), false);
  assert.equal(r.story.prologue!.hasJob, true);
  const state = { ...newGame(1, CTX), story: r.story };
  const v = lifeView(state, CTX, r.story, { guest: true });
  assert.equal(v.main.kind, "signup");
  // One more step is refused.
  const more = replayGuest([...TWO_MONTHS, { type: "payday", save: "none" }], { seed: 1 });
  assert.deepEqual(more.ok ? null : more.error, "guest_limit");
});

test("the replay doesn't depend on the seed (months 0 and 1 make no draws)", () => {
  const a = replayGuest(TWO_MONTHS, { seed: 1, nowIso: "2026-12-06T00:00:00.000Z" });
  const b = replayGuest(TWO_MONTHS, { seed: 987_654_321, nowIso: "2026-12-06T00:00:00.000Z" });
  assert.ok(a.ok && b.ok);
  assert.deepEqual(a.story, b.story);
});

test("a tampered guest list is refused whole", () => {
  const refused = (actions: StoryAction[]) => {
    const r = replayGuest(actions, { seed: 1 });
    return r.ok ? null : r.error;
  };
  assert.equal(refused([{ type: "payday", save: "some" }]), "no_onboard");
  assert.equal(refused([...TWO_MONTHS.slice(0, 2), { type: "payday", save: "most" }]), "wrong_phase");
  assert.equal(refused([...TWO_MONTHS.slice(0, 2), { type: "card", option: "free-money" }]), "unknown_option");
  assert.equal(refused([TWO_MONTHS[0], TWO_MONTHS[0]]), "onboard_twice");
  assert.equal(refused([TWO_MONTHS[0], { type: "bridgePath", path: "work" }]), "wrong_stage");
  // Jumping ahead to month 3's scam (a 徽章 milestone) can't be reached in a guest life.
  const long = [...TWO_MONTHS, { type: "payday", save: "none" }, { type: "card", option: "never" }, { type: "endMonth" }, { type: "payday", save: "none" }, { type: "card", option: "check" }] as StoryAction[];
  assert.equal(refused(long), "guest_limit");
  // A cookie that isn't a well-formed list is no life at all.
  assert.equal(decodeGuest("not-base64-json"), null);
  assert.equal(decodeGuest(encodeGuest({ v: 1, avatar: DEFAULT_AVATAR, actions: [] })), null);
  const tooMany = Array.from({ length: GUEST_MAX_ACTIONS + 1 }, () => ({ type: "whatIf" }) as StoryAction);
  assert.equal(decodeGuest(encodeGuest({ v: 1, avatar: DEFAULT_AVATAR, actions: tooMany })), null);
  const state = { v: 1, avatar: DEFAULT_AVATAR, actions: [TWO_MONTHS[0]], prologue: { cash: 999_999 } };
  const decoded = decodeGuest(Buffer.from(JSON.stringify(state)).toString("base64url"));
  assert.ok(decoded && !("prologue" in decoded), "extra fields (a state) are dropped, never read");
});

test("guest sign-up: the life is replayed into the account on the server, no 徽章 or ledger rows (dev store)", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "guest-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/guestLifeFlow.ts")], {
      cwd: dir,
      encoding: "utf8",
      env: {
        ...process.env,
        NODE_PATH: path.join(dir, "node_modules"),
        NODE_ENV: "test",
        USE_DEV_STORE: "1",
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        TSX_TSCONFIG_PATH: path.join(ROOT, "tsconfig.json"),
      },
      timeout: 120_000,
    });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /guest life flow: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("B5 and D8: /life sends a signed-in student with a guest life through the server claim, which clears the cookie and says D8 once", () => {
  const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
  for (const page of ["app/(app)/(tabs)/life/page.tsx", "app/(app)/life/start/page.tsx"]) {
    assert.match(read(page), /if \(await readGuestCookie\(\)\) redirect\("\/api\/life\/guest\/claim"\)/, page);
  }
  const route = read("app/api/life/guest/claim/route.ts");
  assert.match(route, /export async function GET/);
  assert.doesNotMatch(route, /export async function POST/);
  assert.match(route, /maxAge: 0/);
  assert.match(route, /already_onboarded[\s\S]*?searchParams\.set\("trial", "dropped"\)/);
  assert.match(read("components/life/LifeHome.tsx"), /這台裝置上的試玩沒有存進帳號。/);
  // The browser never claims: no client fetch of the claim route.
  assert.doesNotMatch(read("components/life/LifeStart.tsx"), /fetch\("\/api\/life\/guest\/claim"/);
});

test("D17: the learning card is drawn in the browser, with no QR and no code in a URL or file name", () => {
  const src = readFileSync(path.join(ROOT, "components/LearnCard.tsx"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.match(src, /存下我的學習卡/);
  assert.doesNotMatch(src, /qr/i);
  assert.doesNotMatch(src, /fetch\(|href=\{?`[^`]*\$\{code/);
  assert.match(src, /new File\(\[blob\], "finline-學習卡\.png"/);
  assert.match(readFileSync(path.join(ROOT, "components/SignupForm.tsx"), "utf8"), /<LearnCard name=\{name\.trim\(\)\} code=\{code\} \/>/);
});
