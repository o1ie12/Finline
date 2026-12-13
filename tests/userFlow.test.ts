/**
 * The user flow restructure (2026-12-06, branch feat/user-flow), Phases B–F.
 * Phase A's events and funnel have their own files.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/userFlow.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { FRAUD_CARDS, computeFraud } from "@/lib/sims/fraud";
import { guestGame, readGuestGame, GUEST_GAME_KEY } from "@/lib/tryGame";
import { homeHref, homeLabel } from "@/lib/home";
import { HOME_HREF, HOME_LABEL } from "@/lib/flags";
import { homeFor } from "@/lib/modeModel";
import { startFrom } from "@/lib/firstRun";
import { replayGuest } from "@/lib/lifeGame/guest";
import { newGame } from "@/lib/lifeGame/engine";
import { tourOfferDue, lifeView } from "@/lib/lifeGame/lifeView";
import { adultStory, newStory, type StoryAction } from "@/lib/lifeGame/story";
import { LifeStateSchema } from "@/lib/lifeGame/types";
import { STATE_VERSION } from "@/lib/lifeGame/constants";
import { CHAPTERS, lineMeetsAt } from "@/lib/lifeGame/chapters";
import { prologueCalendarMonth, schoolYearLabel } from "@/lib/lifeGame/story";
import { practiceShelf, runScore } from "@/lib/practiceShelf";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const code = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

// ---------------------------------------------------------------- Phase B

test("B1: the guest result counts the scams the player answered, and keeps two missed cards, believed scams first", () => {
  const scams = FRAUD_CARDS.filter((c) => c.isScam);
  const real = FRAUD_CARDS.filter((c) => !c.isScam);
  const answers: Record<string, boolean> = {
    [scams[0].id]: true, // caught
    [scams[1].id]: false, // believed
    [scams[2].id]: true, // caught
    [real[0].id]: true, // false alarm
    [real[1].id]: false,
  };
  const g = guestGame(computeFraud(answers), answers, new Date("2026-12-06T08:00:00Z"));
  assert.equal(g.game, "scam");
  assert.equal(g.caught, 2);
  assert.equal(g.total, 3);
  assert.deepEqual(g.missed, [scams[1].id, real[0].id]);
  assert.equal(g.at, "2026-12-06T08:00:00.000Z");
  // nothing answered: every scam card counts, none caught
  const none = guestGame(computeFraud({}), {}, new Date());
  assert.equal(none.caught, 0);
  assert.equal(none.total, scams.length);
  assert.deepEqual(none.missed, []);
});

test("B1: a stored result is read back only when it is well formed", () => {
  const g = guestGame(computeFraud({ [FRAUD_CARDS[0].id]: true }), { [FRAUD_CARDS[0].id]: true }, new Date());
  assert.deepEqual(readGuestGame(JSON.stringify(g)), g);
  assert.equal(readGuestGame(null), null);
  assert.equal(readGuestGame("{"), null);
  assert.equal(readGuestGame(JSON.stringify({ ...g, game: "other" })), null);
  assert.equal(readGuestGame(JSON.stringify({ ...g, caught: 5, total: 2 })), null);
  assert.equal(readGuestGame(JSON.stringify({ ...g, at: "soon" })), null);
  assert.deepEqual(readGuestGame(JSON.stringify({ ...g, missed: ["nope", 3] }))?.missed, []);
  assert.equal(GUEST_GAME_KEY, "fs_guest_game");
});

test("B1: the guest game posts nothing and calls no coach", () => {
  const sim = code("components/sims/FraudSim.tsx");
  assert.match(sim, /if \(result && guest\) return null;/, "the guest result is drawn by /try/scam, so CoachPanel never mounts");
  assert.match(sim, /guest \? \{ guest: scoreGuest \}/);
  const hook = code("components/sims/useSimRun.ts");
  const guestBranch = hook.slice(hook.indexOf("if (guest) {"), hook.indexOf("const res = await fetch"));
  assert.match(guestBranch, /return;/, "the guest branch returns before the fetch");
  const page = code("components/try/ScamTry.tsx");
  assert.doesNotMatch(page, /fetch\(|CoachPanel/);
  assert.match(page, /href="\/life\/start\?from=game"/);
  assert.match(page, /在人生裡，這種訊息會在你 16 歲那年傳到你手機上。/);
  assert.match(page, /track\("game_done"/);
  assert.match(page, /track\("game_to_life"\)/);
  assert.match(code("app/(site)/try/scam/page.tsx"), /title: "60 秒抓詐騙"/);
});

test("B2: the hero test reads fs_v on the server; signed-in visitors see the way home and no test", () => {
  const page = code("app/(site)/page.tsx");
  assert.match(page, /LANDING_SPLIT && !student \? readVariant\(\(await cookies\(\)\)\.get\(VARIANT_COOKIE\)/);
  const landing = code("components/landing/Landing.tsx");
  assert.match(landing, /const game = !signedIn && variant === "game";/);
  assert.match(landing, /先玩一局：60 秒抓詐騙/);
  assert.match(landing, /直接開始你的人生/);
  assert.match(landing, /只想上課？看課程目錄/, "the courses link stays in both versions");
  assert.match(landing, /event="hero_click"/);
  assert.match(landing, /event="courses_link_click"/);
  // 回到課程 for a course-home student
  assert.equal(homeLabel("courses"), "回到課程");
  assert.equal(homeLabel("life"), HOME_LABEL);
  assert.equal(homeHref("courses"), "/map");
});

// ---------------------------------------------------------------- Phase C

const CTX = { completed: new Set<string>(), profile: {}, studentLoanMonthly: null, goal: null };
const MONTH0: StoryAction[] = [
  { type: "onboard", school: { track: "general", dept: null } },
  { type: "payday", save: "some" },
  { type: "card", option: "basic" },
];
const MONTH1: StoryAction[] = [{ type: "payday", save: "most" }, { type: "card", option: "take" }, { type: "endMonth" }];

test("C4: the tour offer is due once month 0's summary closes, and never after it is answered", () => {
  const summary = replayGuest(MONTH0, { seed: 1 });
  assert.ok(summary.ok);
  assert.equal(summary.story.prologue!.phase, "summary");
  assert.equal(tourOfferDue(summary.story), false, "not while the summary is open");
  const after = replayGuest([...MONTH0, { type: "endMonth" }], { seed: 1 });
  assert.ok(after.ok);
  assert.equal(tourOfferDue(after.story), true);
  assert.equal(lifeView({ ...newGame(1, CTX), story: after.story }, CTX, after.story, { guest: true }).tourOffer, true);
  const answered = replayGuest([...MONTH0, { type: "endMonth" }, { type: "tourOffer" }], { seed: 1 });
  assert.ok(answered.ok);
  assert.equal(answered.story.tourOffered, true);
  assert.equal(tourOfferDue(answered.story), false);
  // later months never bring it back
  const later = replayGuest([...MONTH0, { type: "endMonth" }, { type: "tourOffer" }, ...MONTH1], { seed: 1 });
  assert.ok(later.ok);
  assert.equal(tourOfferDue(later.story), false);
  // a fresh story and a pre-人生 adult never see it before they should
  assert.equal(newStory().tourOffered, false);
  assert.equal(tourOfferDue(newStory()), false);
  assert.equal(adultStory(1000).tourOffered, true);
});

test("C4: the answer survives the guest replay and the claim, even after the last guest month", () => {
  const actions: StoryAction[] = [...MONTH0, { type: "endMonth" }, ...MONTH1, { type: "tourOffer" }];
  const guest = replayGuest(actions, { seed: 7 });
  assert.ok(guest.ok, "tourOffer is not a turn, so the guest limit does not refuse it");
  assert.equal(guest.story.tourOffered, true);
  // the claim replays the same list onto the account's own fresh story
  const claimed = replayGuest(actions, { seed: 99, start: newStory() });
  assert.ok(claimed.ok);
  assert.equal(claimed.story.tourOffered, true);
  // a turn after the limit is still refused
  const over = replayGuest([...actions, { type: "payday", save: "some" }], { seed: 7 });
  assert.equal(over.ok, false);
});

test("C4: an old save (version 4) reads as version 5; one past month 0 is not offered the tour", () => {
  const at = (month: number, stage: "prologue" | "adult" = "prologue") => {
    const story = { ...newStory(), onboarded: true, stage, prologue: stage === "prologue" ? { ...newStory().prologue!, month } : null } as Record<string, unknown>;
    delete story.tourOffered;
    return LifeStateSchema.parse(JSON.parse(JSON.stringify({ ...newGame(3, CTX), version: 4, story })));
  };
  assert.equal(STATE_VERSION, 5);
  assert.equal(at(0).version, 5);
  assert.equal(at(0).story!.tourOffered, false);
  assert.equal(at(1).story!.tourOffered, true);
  assert.equal(at(0, "adult").story!.tourOffered, true);
});

test("C1–C3: 我想先上課, where the start came from, and the dead ?welcome=1 is gone", () => {
  assert.equal(startFrom("game"), "game");
  assert.equal(startFrom("landing"), "landing");
  assert.equal(startFrom(null), "direct");
  assert.equal(startFrom("elsewhere"), "direct");
  const start = code("components/life/LifeStart.tsx");
  assert.match(start, /我想先上課/);
  assert.match(start, /href="\/lines"/, "a guest goes to the catalogue");
  assert.match(start, /\/api\/account\/home/, "a student's home becomes 課程");
  assert.match(start, /lifeStartDone\(startFrom\(from\)\)/);
  assert.doesNotMatch(read("app/(app)/(tabs)/life/page.tsx"), /welcome/);
  assert.doesNotMatch(code("components/life/LifeHome.tsx"), /welcome/);
  assert.match(code("components/life/LifeHome.tsx"), /track\("guest_wall"\)/);
  assert.match(code("components/life/LifeHome.tsx"), /要看一下畫面怎麼看嗎？/);
});

// ---------------------------------------------------------------- Phase D

test("D: lineMeetsAt names when the life first reaches each of the 12 lines", () => {
  const expected: Record<string, string> = {
    qixin: "高二 · 9 月",
    zhapian: "高二 · 12 月",
    cunqian: "高二 · 1 月",
    baoshui: "高二 · 5 月",
    zhiya: "高二 · 10 月",
    xinyong: "大一",
    xuedai: "十八歲",
    zuwu: "十八歲",
    baoxian: "出社會",
    touzi: "出社會",
    chuangye: "出社會",
    caiwujuece: "出社會",
  };
  assert.equal(CHAPTERS.length, 12);
  assert.deepEqual(Object.fromEntries(CHAPTERS.map((c) => [c.slug, lineMeetsAt(c.slug)])), expected);
  // the prologue labels are the story's own
  for (const c of CHAPTERS) {
    const t = c.parts[0].trigger;
    if (t.stage === "prologue") assert.equal(lineMeetsAt(c.slug), `${schoolYearLabel(t.month)} · ${prologueCalendarMonth(t.month)} 月`);
  }
  assert.equal(lineMeetsAt("nope"), null);
});

test("D: a line is met through the life, 課程 or an earlier run; met lines sort by last played", () => {
  const none = practiceShelf({ route: null, stationsDone: new Set(), completedLines: new Set(), runs: [] });
  assert.equal(none.met.length, 0, "a new student with no life has met nothing");
  assert.deepEqual(none.locked.map((l) => l.slug), CHAPTERS.map((c) => c.slug), "locked lines keep chapter order");

  const shelf = practiceShelf({
    route: { qixin: "done", zhiya: "open", cunqian: "locked" },
    stationsDone: new Set([4]), // 信用線's first station, finished in 課程
    completedLines: new Set(["zuwu"]),
    runs: [
      { line_slug: "touzi", created_at: "2026-12-01T00:00:00Z", outcome_summary: { score: 3, total: 5 } },
      { line_slug: "touzi", created_at: "2026-11-01T00:00:00Z", outcome_summary: { score: 4, total: 5 } },
      { line_slug: "zhiya", created_at: "2026-12-03T00:00:00Z", outcome_summary: { kind: "no score" } },
      { line_slug: "zhapian", created_at: "2026-11-20T00:00:00Z", outcome_summary: { correct: 12, total: 20 } },
    ],
  });
  assert.deepEqual(
    shelf.met.map((l) => l.slug),
    ["zhiya", "touzi", "zhapian", "qixin", "xinyong", "zuwu"],
    "played lines by last played, then the rest in chapter order",
  );
  assert.ok(!shelf.met.some((l) => l.slug === "cunqian"), "a locked route stop alone is not met");
  assert.deepEqual(shelf.met.find((l) => l.slug === "touzi")!.best, { score: 4, total: 5 }, "the best run, not the last");
  assert.equal(shelf.met.find((l) => l.slug === "zhiya")!.best, null, "no score stored, none shown");
  assert.deepEqual(shelf.met.find((l) => l.slug === "zhapian")!.best, { score: 12, total: 20 });
  assert.equal(shelf.locked.find((l) => l.slug === "cunqian")!.when, "高二 · 1 月");
  assert.equal(runScore({ score: 6, total: 5 }), null);
  assert.equal(runScore({ score: 1, total: 0 }), null);
});

test("D: the 練習 page reads the save without creating one, and the shelf logs its taps", () => {
  const page = code("app/(app)/(tabs)/practice/page.tsx");
  // Rebuild Phase 2: the read moved to a loader that 練習 and 遊戲 share.
  const loader = code("components/practice/loadShelf.ts");
  assert.match(page, /await loadShelf\(student\)/);
  assert.match(code("app/(app)/(tabs)/games/page.tsx"), /await loadShelf\(student\)/);
  assert.match(loader, /getSoloLifeSave/);
  for (const f of [page, loader, code("app/(app)/(tabs)/games/page.tsx")]) assert.doesNotMatch(f, /loadLife|loadOrCreateSolo|persist\(/);
  assert.match(page, /你在人生裡遇過的遊戲，都可以在這裡重玩。每次情況都不一樣，結果不會改變你的人生。/);
  const shelf = code("components/practice/PracticeShelf.tsx");
  assert.match(shelf, /在人生裡遇到才會開 · \{l\.when\}/);
  assert.match(shelf, /想現在就玩？/);
  assert.match(shelf, /這一條也可以在課程裡先上，上完就會解鎖。/);
  assert.match(shelf, /href=\{`\/line\/\$\{askingLine\.slug\}`\}>去課程/);
  assert.match(shelf, /track\("practice_locked_tap"/);
  assert.match(shelf, /track\("practice_play"/);
  assert.match(shelf, /你的人生還沒開始/);
  assert.match(shelf, /<button\s+type="button"\s+className=\{p\.locked\}/);
});

// ---------------------------------------------------------------- Phase E

test("E1: homeFor takes the stored home, both values", () => {
  assert.equal(homeFor("life"), HOME_HREF);
  assert.equal(homeFor("courses"), "/map");
  assert.equal(homeFor(null), HOME_HREF);
});

test("E2: POST /api/account/home is signed in only, rate limited, logs home_set, and mirrors fs_home", () => {
  const route = code("app/api/account/home/route.ts");
  assert.match(route, /if \(!student\) return NextResponse\.json\(\{ error: "no_session" \}, \{ status: 401 \}\)/);
  assert.match(route, /isLimited\(HOME_CHANGES_PER_STUDENT, student\.id\)/);
  assert.match(route, /logEvent\("home_set", \{ home \}, \{ studentId: student\.id \}\)/);
  assert.match(route, /res\.cookies\.set\(HOME_COOKIE, home/);
  const settings = code("app/(app)/(tabs)/settings/page.tsx");
  assert.match(settings, /<Row title="打開錢途時先到" hint=\{TABS_V2 \? "進度都會互相算。" : "兩邊的進度會互相算。"\}>/);
  const choice = code("components/settings/HomeChoice.tsx");
  assert.match(choice, /role="radiogroup"/);
  assert.match(choice, /label: "人生"[\s\S]*label: "課程"/);
});

test("E2: sign-up from a course page carries ?next=, so the home becomes 課程", () => {
  const course = code("components/course/CoursePage.tsx");
  assert.doesNotMatch(course, /"\/signup"/, "no bare /signup link on the course page");
  assert.match(course, /`\/signup\?next=\/line\/\$\{line\.slug\}`/);
  assert.match(code("components/course/Catalogue.tsx"), /href="\/signup\?next=\/lines"/);
});

test("E: /map shows a course-home student where their life stands, and nothing to a life-home student", () => {
  const map = code("app/(app)/(tabs)/map/page.tsx");
  assert.match(map, /student\.home === "courses" \? <LifeResume/);
  const card = code("components/route/LifeResume.tsx");
  assert.match(card, /你的人生停在 \{timeLabel\}/);
  assert.match(card, /href="\/life"/);
  assert.match(card, /也可以用人生的方式學/);
  assert.match(card, /href="\/life\/start"/);
  // read only: peekLife never creates a save
  const server = code("lib/lifeGame/lifeServer.ts");
  const peek = server.slice(server.indexOf("export async function peekLife"), server.indexOf("export async function loadLife"));
  assert.doesNotMatch(peek, /loadOrCreateSolo|persist\(|createLifeSave/);
});

test("E3: a station played in 人生 shows as done on /map and /line/{slug} (dev store)", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "life-course-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/lifeToCourseFlow.ts")], {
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
    assert.match(run.stdout, /life to course flow: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- Phase F

test("F: /class links to the whole catalogue; fs_v is only ever set on /", () => {
  assert.match(code("app/(site)/class/page.tsx"), /href="\/lines"[^>]*>\s*看全部課程和對應課綱/);
  const proxy = code("proxy.ts");
  assert.match(proxy, /pathname === "\/"/);
  const matcher = proxy.slice(proxy.indexOf("matcher"));
  assert.doesNotMatch(matcher, /class|teachers/);
});
