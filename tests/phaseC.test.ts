/**
 * Master fix spec, Phase C (2026-12-06): lessons come after the decision.
 * The opening times, the 2-month hold and D9 are in tests/lifeStory.test.ts;
 * this file covers the offer card, old saves, the 詐騙線 mapping, recaps for
 * units done in 課程, and D6.
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/phaseC.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { newGame, type GameContext } from "@/lib/lifeGame/engine";
import { CHAPTERS, partOf } from "@/lib/lifeGame/chapters";
import { STATE_VERSION } from "@/lib/lifeGame/constants";
import { lifeView } from "@/lib/lifeGame/lifeView";
import { BRIDGE_CARDS, applyStoryAction, finishPart, newStory, waitingParts, type Story, type StoryAction, type StoryCtx } from "@/lib/lifeGame/story";
import { LifeStateSchema } from "@/lib/lifeGame/types";
import { PROLOGUE_CARDS } from "@/lib/lifeGame/prologueCards";

const ROOT = path.resolve(__dirname, "..");
const CTX: GameContext = { completed: new Set(), profile: {}, studentLoanMonthly: null };
const sctx = (): StoryCtx => ({ nowIso: "2026-12-06T00:00:00.000Z", draw: () => 0.5, summerJob: false, pensionRate: 0 });

function play(s: Story, actions: StoryAction[]): Story {
  for (const a of actions) {
    const r = applyStoryAction(s, a, sctx());
    if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
    s = r.story;
  }
  return s;
}
const view = (s: Story) => lifeView({ ...newGame(3, CTX), story: s }, CTX, s);
const clear = (s: Story) => {
  const c = structuredClone(s);
  for (const p of waitingParts(c)) finishPart(c, p.key, CHAPTERS.find((x) => x.slug === p.slug)!.skill, "2026-12-06T00:00:00.000Z");
  return c;
};
const ONBOARD: StoryAction = { type: "onboard", school: { track: "general", dept: null } };
const lastOption = (s: Story) => {
  const card = PROLOGUE_CARDS.find((c) => c.month === s.prologue!.month)!;
  return card.options[card.options.length - 1].id;
};
/** One month: payday, the card (the given option, or the last one), the month's end; chapters are not played. */
function month(s: Story, option?: string): Story {
  s = play(s, [{ type: "payday", save: "none" }]);
  if (s.prologue!.phase === "card") s = play(s, [{ type: "card", option: option ?? lastOption(s) }]);
  return play(s, [{ type: "endMonth" }]);
}

test("the offer names what just happened and says 搞懂剛剛發生什麼; the month goes on", () => {
  const s = play(newStory(), [ONBOARD, { type: "payday", save: "some" }, { type: "card", option: "plus" }, { type: "endMonth" }]);
  const v = view(s);
  assert.equal(v.main.kind, "payday");
  assert.equal(v.hold, null);
  assert.equal(v.offer?.key, "qixin:1");
  assert.equal(v.offer?.said, "你剛剛選了「599 比較爽」。");
  assert.ok(v.offer?.line);
  assert.equal(v.offer?.recap, null);
  assert.equal(v.offer?.holdsSoon, false);
  // The home's buttons say it (kind wording, never shaming).
  const home = readFileSync(path.join(ROOT, "components/life/LifeHome.tsx"), "utf8");
  assert.match(home, /搞懂剛剛發生什麼/);
  assert.doesNotMatch(home, /你錯了|太衝動|不應該/);
});

test("after 2 months the part holds the month's end: the summary says 先把「…」這段過完，下個月才會來", () => {
  let s = play(newStory(), [ONBOARD, { type: "payday", save: "some" }, { type: "card", option: "plus" }, { type: "endMonth" }]);
  s = play(s, [{ type: "payday", save: "none" }, { type: "card", option: "skip" }, { type: "endMonth" }, { type: "payday", save: "none" }]);
  // Month 2, before its message: warned, not held.
  let v = view(s);
  assert.equal(v.main.kind, "card");
  assert.equal(v.offer?.key, "qixin:1");
  assert.equal(v.offer?.holdsSoon, true);
  s = play(s, [{ type: "card", option: "never" }]);
  v = view(s);
  assert.equal(v.main.kind, "chapter");
  assert.equal(v.hold, "先把「第一個月，自己管錢」這段過完，下個月才會來。");
  assert.equal(v.offer, null);
  // Only then do the month's notices open the chapter (Phase A rule: never offer a step the server refuses).
  assert.ok(v.phone.filter((n) => n.id.startsWith("card:") || n.id === "pay").every((n) => n.href === null || n.href.startsWith("/life/chapter/")));
});

test("報稅線 part 1 (D2): after the first pay slip for a student with the job; at month 8 for the others, worded 之後打工會用到", () => {
  // Takes the job in month 1: the first slip is month 2's payday, and the part opens after month 2.
  let job = play(newStory(), [ONBOARD]);
  job = clear(month(job, "basic"));
  job = clear(month(job, "take"));
  assert.equal(job.chapters["baoshui:1"], undefined);
  job = month(job);
  assert.equal(job.chapters["baoshui:1"]?.openedMonth, 2);
  // Without the job: after month 8, with the other wording.
  let none = play(newStory(), [ONBOARD]);
  while (none.prologue!.month <= 8) {
    assert.equal(none.chapters["baoshui:1"], undefined, `month ${none.prologue!.month}`);
    none = month(clear(none), none.prologue!.month === 1 ? "skip" : undefined);
  }
  assert.equal(none.chapters["baoshui:1"]?.openedMonth, 8);
  const z = clear(none);
  z.chapters["baoshui:1"] = { ...none.chapters["baoshui:1"]! };
  const v = view(z);
  assert.equal(v.offer?.key, "baoshui:1");
  assert.match(v.offer!.line!, /^之後打工會用到/);
  const zj = clear(job);
  zj.chapters["baoshui:1"] = { ...job.chapters["baoshui:1"]! };
  assert.doesNotMatch(view(zj).offer!.line!, /之後打工會用到/);
});

test("詐騙線 follows its moments (D1 option a, the owner's mapping): 11, 10, 12, 13, then 9 after 穩賺 5%", () => {
  assert.deepEqual(
    CHAPTERS.find((c) => c.slug === "zhapian")!.parts.map((p) => p.station),
    [11, 10, 12, 13, 9],
  );
  // 客服站 after the fake sneaker shop, tied in one line: buying online is when the fake 客服 call comes.
  const z1 = partOf("zhapian:1")!;
  assert.equal(z1.follows, "card:sneakers");
  assert.match(z1.offer!, /網購/);
  assert.match(z1.offer!, /客服/);
  // The 穩賺 5% card is a bridge card for every path (no path on it), and every bridge year has a card, so both paths reach it.
  const five = BRIDGE_CARDS.find((c) => c.body.includes("穩賺月報酬 5%"))!;
  assert.equal(five.year, 2);
  assert.ok(!("path" in five));
  assert.deepEqual(BRIDGE_CARDS.map((c) => c.year), [0, 1, 2, 3]);
  assert.equal(partOf("zhapian:5")!.follows, "bridge:2");
  // cunqian (D1): 習慣站 after 演唱會, 複利站 after 紅包. zhiya (D2): after 打工.
  assert.deepEqual([partOf("cunqian:1")!.station, partOf("cunqian:1")!.follows], [6, "card:concert"]);
  assert.deepEqual([partOf("cunqian:2")!.station, partOf("cunqian:2")!.follows], [3, "card:redEnvelope"]);
  assert.equal(partOf("zhiya:1")!.follows, "card:partTimeOffer");
});

test("an old save (version 2) with an open, waiting chapter loads and plays, with 2 months from the release", () => {
  let story = play(newStory(), [ONBOARD]);
  while (story.prologue!.month < 5) story = clear(month(story));
  // As a version 2 save stored it: a part open, no openedMonth on any entry.
  const v2 = JSON.parse(JSON.stringify({ ...newGame(11, CTX), version: 2, story })) as Record<string, unknown> & { story: { chapters: Record<string, Record<string, unknown>> } };
  v2.story.chapters["cunqian:2"] = { status: "open", openedAt: "2026-12-01T00:00:00.000Z", doneAt: null };
  for (const c of Object.values(v2.story.chapters)) delete c.openedMonth;
  const parsed = LifeStateSchema.parse(v2);
  assert.ok(STATE_VERSION >= 3);
  assert.equal(parsed.version, STATE_VERSION);
  assert.equal(parsed.story!.chapters["cunqian:2"]?.openedMonth, 5);
  assert.ok(Object.values(parsed.story!.chapters).every((c) => c.openedMonth === 5));
  // It plays: months 5 and 6 end; month 7's end waits for the part; played, it goes on.
  let s = month(parsed.story!);
  s = month(s);
  assert.equal(s.prologue!.month, 7);
  s = play(s, [{ type: "payday", save: "none" }]);
  if (s.prologue!.phase === "card") s = play(s, [{ type: "card", option: lastOption(s) }]);
  assert.deepEqual(applyStoryAction(s, { type: "endMonth" }, sctx()), { ok: false, error: "chapter_waiting" });
  assert.equal(play(clear(s), [{ type: "endMonth" }]).prologue!.month, 8);
  // A version 1 save still reads (as before), now as the current version.
  const v1 = { ...newGame(12, CTX), version: 1 } as Record<string, unknown>;
  delete v1.story;
  assert.equal(LifeStateSchema.parse(v1).version, STATE_VERSION);
});

test("a student with 消費線 done in 課程 sees recaps, not units (dev store)", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "recap-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/recapFlow.ts")], {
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
    assert.match(run.stdout, /recap flow: ok/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // The chapter page shows the same recap when opened from the phone.
  const page = readFileSync(path.join(ROOT, "components/life/LifeChapter.tsx"), "utf8");
  assert.match(page, /info\.status === "open" && info\.stationDone/);
  assert.match(page, /step: "recap"/);
});

test("D6: 人生's first chapter ends on its score, without the closing review; 課程 keeps it", () => {
  assert.equal(partOf("qixin:1")!.brief, true);
  assert.equal(CHAPTERS.flatMap((c) => c.parts).filter((p) => p.brief).length, 1);
  const station = readFileSync(path.join(ROOT, "app/(app)/line/[slug]/station/[n]/page.tsx"), "utf8");
  assert.match(station, /briefEnd: !!\(lifeHref && lifePart\?\.brief\)/);
  const end = readFileSync(path.join(ROOT, "components/player/EndCard.tsx"), "utf8");
  assert.match(end, /!brief && \(good\.length \|\| again\.length\)/);
  assert.match(end, /\{brief \? null : \(\s*<div className=\{p\.take\}>/);
});
