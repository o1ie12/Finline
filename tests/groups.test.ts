/**
 * 組隊 Phase 3: the pure rules (codes, nicknames, the weekly card, the
 * badge moment, response shapes), source checks on every group route, and
 * the server flows on a throwaway dev store (tests/support/groupsFlow.ts).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { badgeCards, badgeMoment, badgeNoticeTitle } from "@/lib/groups/badgeMoment";
import { PLAIN_LINE, cardHtml, countedMembers, goalLine, isMonday, weekLabel, weeklyCard, type CardMember } from "@/lib/groups/card";
import {
  ALLOWED_RESPONSE_KEYS,
  BANNED_NICK_PARTS,
  GROUP_COPY,
  GROUP_NAMES,
  JOIN_CODE,
  NICKNAME_COUNT,
  NICK_ADJECTIVES,
  NICK_ANIMALS,
  NOT_LOGIN_CODE,
  freeNickname,
  generateJoinCode,
  cleanGroupName,
  joinPath,
  lineShareUrl,
  listItemOf,
  nicknameAt,
  previewOf,
  readJoinCode,
  readVia,
  viewOfGroup,
} from "@/lib/groups/rules";
import { COLUMNS } from "../scripts/board-card";
import type { GroupMemberRow, GroupRow } from "@/lib/types";

const ROOT = path.resolve(__dirname, "..");

// --- 組隊碼 -------------------------------------------------------------------------

test("a 組隊碼 is three letters (no I or O), a dash and three digits", () => {
  let seed = 7;
  const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % n;
  for (let i = 0; i < 500; i++) {
    const c = generateJoinCode(rand);
    assert.match(c, JOIN_CODE);
    assert.doesNotMatch(c, /[IO]/);
  }
});

test("the join form reads a 組隊碼 in any case and spacing, and refuses a login code", () => {
  assert.deepEqual(readJoinCode("kpx-482"), { ok: true, code: "KPX-482" });
  assert.deepEqual(readJoinCode(" KPX 482 "), { ok: true, code: "KPX-482" });
  assert.deepEqual(readJoinCode("KPX482"), { ok: true, code: "KPX-482" });
  // Access codes are 6 characters from ABCDEFGHJKMNPQRSTUVWXYZ23456789.
  assert.deepEqual(readJoinCode("AB3CD7"), { ok: false, reason: "login_code" });
  assert.deepEqual(readJoinCode("ab3-cd7"), { ok: false, reason: "login_code" });
  assert.deepEqual(readJoinCode("hello"), { ok: false, reason: "shape" });
  assert.deepEqual(readJoinCode(42), { ok: false, reason: "shape" });
  assert.equal(NOT_LOGIN_CODE, "這是組隊碼，不是你的登入碼。登入碼不要給任何人。");
});

test("links: via is line, ig or copy (anything else is a typed code); LINE gets text and link only", () => {
  assert.equal(readVia("line"), "line");
  assert.equal(readVia("ig"), "ig");
  assert.equal(readVia("copy"), "copy");
  assert.equal(readVia("evil"), "code");
  assert.equal(readVia(undefined), "code");
  assert.equal(joinPath("KPX-482", "line"), "/join/KPX-482?via=line");
  const u = new URL(lineShareUrl("https://example.org/join/KPX-482?via=line", "放學後"));
  assert.equal(u.origin + u.pathname, "https://line.me/R/share");
  assert.match(u.searchParams.get("text")!, /放學後.*https:\/\/example\.org\/join\/KPX-482\?via=line$/);
});

test("group names are typed, cleaned and checked", () => {
  assert.deepEqual(cleanGroupName("  熬夜  存錢團 "), { ok: true, name: "熬夜 存錢團" });
  assert.deepEqual(cleanGroupName("ＡＢＣ小隊"), { ok: true, name: "ABC小隊" });
  assert.deepEqual(cleanGroupName("零\u200b花\u0007錢"), { ok: true, name: "零花錢" });
  for (const n of GROUP_NAMES.friends.concat(GROUP_NAMES.class)) assert.ok(cleanGroupName(n).ok, n);
  const problem = (v: unknown) => { const r = cleanGroupName(v); return r.ok ? null : r.problem; };
  assert.equal(problem("   "), "empty");
  assert.equal(problem(42), "empty");
  assert.equal(problem("一二三四五六七八九十一二三"), "long");
  assert.equal(problem("加我 @abc"), "contact");
  assert.equal(problem("line.me/ti/p"), "contact");
  assert.equal(problem("0912 345 678"), "contact");
  assert.equal(problem("座號１２３４"), "contact");
  assert.equal(problem("靠 北 隊"), "word");
  assert.equal(problem("F U C K"), "word");
});

// --- nicknames ---------------------------------------------------------------------------

test("no nickname combination contains a banned word", () => {
  assert.equal(NICKNAME_COUNT, NICK_ADJECTIVES.length * NICK_ANIMALS.length);
  const seen = new Set<string>();
  for (const adj of NICK_ADJECTIVES) {
    for (const animal of NICK_ANIMALS) {
      const nick = `${adj}${animal}`;
      for (const bad of BANNED_NICK_PARTS) assert.ok(!nick.includes(bad), `${nick} contains ${bad}`);
      assert.ok(nick.length >= 2 && nick.length <= 12, nick);
      seen.add(nick);
    }
  }
  assert.equal(seen.size, NICKNAME_COUNT, "every combination is distinct");
  for (let i = 0; i < NICKNAME_COUNT; i++) assert.ok(seen.has(nicknameAt(i)));
});

test("freeNickname skips taken ones (case-free), avoids the current one, and runs out cleanly", () => {
  const rand = () => 0;
  const first = freeNickname([], rand)!;
  assert.notEqual(freeNickname([first], rand), first);
  assert.notEqual(freeNickname([], rand, first), first);
  const all = Array.from({ length: NICKNAME_COUNT }, (_, i) => nicknameAt(i));
  assert.equal(freeNickname(all, rand), null);
  assert.equal(freeNickname(all.slice(1), rand), all[0]);
});

// --- response shapes ---------------------------------------------------------------------

const GROUP: GroupRow = {
  id: "11111111-1111-4111-8111-111111111111",
  join_code: "KPX-482",
  name: "放學後",
  kind: "friends",
  owner_student_id: "aaaaaaaa-0000-4000-8000-000000000001",
  max_members: 30,
  board_enabled: false,
  created_at: "2027-01-01T00:00:00Z",
  archived_at: null,
};
const row = (student_id: string, nickname: string, role: GroupMemberRow["role"] = "member"): GroupMemberRow => ({
  group_id: GROUP.id,
  student_id,
  role,
  nickname,
  joined_at: "2027-01-01T00:00:00Z",
  left_at: null,
  board_opt_out: false,
  joined_via: "line",
});

function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) {
      out.add(k);
      keysOf(x, out);
    }
  }
  return out;
}

test("every response shape carries only allowed keys, never a student id", () => {
  const owner = row(GROUP.owner_student_id!, "安靜石虎", "owner");
  const me = row("bbbbbbbb-0000-4000-8000-000000000002", "勇敢穿山甲");
  for (const shape of [viewOfGroup(GROUP, me, [owner, me]), listItemOf(GROUP, me, 2), previewOf(GROUP, 2)]) {
    for (const k of keysOf(shape)) assert.ok(ALLOWED_RESPONSE_KEYS.has(k), `key ${k}`);
    const json = JSON.stringify(shape);
    assert.ok(!json.includes(owner.student_id) && !json.includes(me.student_id));
    assert.ok(!/joined_via|joined_at|student_id|board_opt_out/.test(json));
  }
  // "name" is the group's preset name; no student field is allowed.
  for (const k of ["school", "grade", "access_code", "student_id", "points_total", "score", "cash", "netWorth"]) assert.ok(!ALLOWED_RESPONSE_KEYS.has(k), k);
  const view = viewOfGroup(GROUP, me, [owner, me]);
  assert.deepEqual(view.members, [
    { nickname: "安靜石虎", you: false, owner: true },
    { nickname: "勇敢穿山甲", you: true, owner: false },
  ]);
});

// --- routes ---------------------------------------------------------------------------

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

test("every group route goes through requireGroupMember and answers 404 otherwise", () => {
  const routes = [...files(path.join(ROOT, "app/api/groups/[id]")), path.join(ROOT, "app/(app)/(tabs)/groups/[id]/page.tsx")].filter((f) => /\.(ts|tsx)$/.test(f));
  assert.ok(routes.length >= 2);
  for (const f of routes) {
    const src = readFileSync(f, "utf8");
    assert.match(src, /requireGroupMember\(/, f);
    assert.match(src, /notFound\(\)/, f);
    // Each handler checks before it does anything else with the group.
    for (const handler of src.split(/export (?:default )?async function /).slice(1)) {
      if (!/params/.test(handler)) continue;
      assert.match(handler, /requireGroupMember\(/, `${f}: a handler without requireGroupMember`);
    }
  }
  // The join route and page refuse a login code before looking anything up.
  const join = readFileSync(path.join(ROOT, "app/api/groups/join/route.ts"), "utf8");
  assert.ok(join.indexOf("readJoinCode") >= 0 && join.indexOf("readJoinCode") < join.indexOf("joinGroup("), "readJoinCode runs before joinGroup");
  assert.match(join, /NOT_LOGIN_CODE/);
  const joinPage = readFileSync(path.join(ROOT, "app/(app)/join/[code]/page.tsx"), "utf8");
  assert.ok(joinPage.indexOf("readJoinCode") < joinPage.indexOf("joinPreview("));
  // No route or page selects from the students table for a group.
  for (const f of [...files(path.join(ROOT, "app/api/groups")), path.join(ROOT, "lib/groups/server.ts")]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /from\("students"\)|getStudentById/, f);
  }
});

test("removing a member: an inline confirm with the warning, never a browser confirm(); the removed student is told", () => {
  const detail = readFileSync(path.join(ROOT, "components/groups/GroupDetail.tsx"), "utf8");
  assert.match(detail, /REMOVE_WARNING = "移除後，這個人不能再用組隊碼加回來。"/);
  assert.match(detail, /\{REMOVE_WARNING\}/);
  assert.doesNotMatch(detail, /window\.confirm|\bconfirm\(/);
  assert.doesNotMatch(detail, /kind: "remove"/, "removal is not in the alert");
  assert.equal(GROUP_COPY.removed, "你已被移出這個隊伍");
  const joinPage = readFileSync(path.join(ROOT, "app/(app)/join/[code]/page.tsx"), "utf8");
  assert.match(joinPage, /wasRemoved\(student/);
  assert.match(joinPage, /GROUP_COPY\.removed/);
});

// --- the weekly card -------------------------------------------------------------------

const WEEK = "2027-01-04"; // a Monday
const before = "2027-01-01T00:00:00Z";
const m = (nickname: string, clears: number, extra: Partial<CardMember> = {}): CardMember => ({
  nickname,
  role: "member",
  joined_at: before,
  left_at: null,
  board_opt_out: false,
  clears,
  badges: [],
  ...extra,
});

test("the week is a Taipei Monday", () => {
  assert.ok(isMonday(WEEK));
  assert.ok(!isMonday("2027-01-05"));
  assert.ok(!isMonday("2027-1-4"));
  assert.equal(weekLabel(WEEK), "1 月 4 日 – 1 月 10 日");
});

test("only members who joined before the week, still in, not removed, count", () => {
  const ms = [
    m("A", 1),
    m("B", 1, { joined_at: "2027-01-03T16:00:00Z" }), // Monday 00:00 Taipei: not before
    m("C", 1, { joined_at: "2027-01-03T15:59:59Z" }),
    m("D", 1, { left_at: "2027-01-02T00:00:00Z" }),
    m("E", 1, { role: "removed", left_at: "2027-01-02T00:00:00Z" }),
  ];
  assert.deepEqual(countedMembers(ms, WEEK).map((x) => x.nickname), ["A", "C"]);
});

test("goal line: a count from five members, 達標 or 還差一點 under five", () => {
  assert.equal(goalLine([m("A", 2), m("B", 0), m("C", 1), m("D", 1), m("E", 0), m("F", 3)]), "本週 6 人中 4 人過了至少一站");
  assert.equal(goalLine([m("A", 1), m("B", 0)]), "本週達標");
  assert.equal(goalLine([m("A", 1), m("B", 0), m("C", 0)]), "本週還差一點");
  assert.equal(goalLine([]), "本週還差一點");
});

test("ranking: top three places with ties, opted-out and class owners left out, the rest counted", () => {
  const ms = [m("甲", 5), m("乙", 5), m("丙", 3), m("丁", 2), m("戊", 1), m("己", 0), m("庚", 9, { board_opt_out: true })];
  const card = weeklyCard({ name: "放學後", kind: "friends", week: WEEK, members: ms });
  assert.deepEqual(
    card.ranking!.map((r) => [r.place, r.nickname, r.clears]),
    [
      [1, "乙", 5],
      [1, "甲", 5],
      [3, "丙", 3],
    ],
  );
  // 丁, 戊 and the opted-out 庚 made progress; none is named.
  assert.equal(card.others, 3);
  assert.equal(card.goal, "本週 7 人中 6 人過了至少一站");

  const cls = weeklyCard({ name: "全班一起", kind: "class", week: WEEK, members: [m("師", 9, { role: "owner" }), m("a", 1), m("b", 1), m("c", 0), m("d", 0)] });
  assert.ok(!cls.ranking!.some((r) => r.nickname === "師"));
  const friends = weeklyCard({ name: "放學後", kind: "friends", week: WEEK, members: [m("開", 9, { role: "owner" }), m("a", 1), m("b", 1), m("c", 0), m("d", 0)] });
  assert.equal(friends.ranking![0].nickname, "開");
});

test("ranking: under five members there is none; ties never push past six rows", () => {
  const small = weeklyCard({ name: "放學後", kind: "friends", week: WEEK, members: [m("a", 3), m("b", 1), m("c", 0), m("d", 0)] });
  assert.equal(small.ranking, null);
  assert.equal(small.others, null);
  assert.equal(small.goal, "本週達標");
  const tied = weeklyCard({ name: "放學後", kind: "friends", week: WEEK, members: Array.from({ length: 9 }, (_, i) => m(`n${i}`, 2)) });
  assert.equal(tied.ranking!.length, 6);
  assert.ok(tied.ranking!.every((r) => r.place === 1));
  assert.equal(tied.others, 3);
});

test("the card shows nicknames, clears and 徽章 only; --plain shows none of them", () => {
  const card = weeklyCard({ name: "放學後", kind: "friends", week: WEEK, members: [m("安靜石虎", 3, { badges: ["dca", "nope"] }), m("b", 2), m("c", 1), m("d", 1), m("e", 0)] });
  assert.deepEqual(card.ranking![0].badges, ["dca"]);
  const html = cardHtml(card, "line");
  assert.match(html, /放學後/);
  assert.match(html, /本週 5 人中 4 人過了至少一站/);
  assert.match(html, /安靜石虎/);
  assert.match(html, /width:1080px;height:1080px/);
  assert.match(cardHtml(card, "ig"), /width:1080px;height:1920px/);
  assert.doesNotMatch(html, /NT\$|元|分數|前測|後測|答錯|詐騙/);
  const plain = cardHtml(card, "line", true);
  assert.match(plain, new RegExp(PLAIN_LINE));
  assert.doesNotMatch(plain, /安靜石虎|本週 5 人/);
  // The goal line is set larger than any ranking row.
  const goal = Number(/\.goal\{font:900 (\d+)px/.exec(html)![1]);
  const rank = Number(/\.rank li\{[^}]*font:700 (\d+)px/.exec(html)![1]);
  assert.ok(goal > rank);
  // A nickname is escaped into the page.
  assert.doesNotMatch(cardHtml(weeklyCard({ name: "<b>", kind: "friends", week: WEEK, members: [] }), "line"), /<p class="name"><b>/);
});

test("the card script never reads a personal column", () => {
  const cols = Object.values(COLUMNS).flatMap((c) => c.split(/,\s*/));
  for (const bad of ["school", "grade", "access_code", "google_email", "score", "total", "correct", "cash", "net_worth", "payload"]) {
    assert.ok(!cols.includes(bad), bad);
  }
  assert.ok(!("students" in COLUMNS));
  assert.doesNotMatch(readFileSync(path.join(ROOT, "scripts/board-card.ts"), "utf8"), /from\("students"\)/);
});

// --- the badge moment -----------------------------------------------------------------

test("a badge's moment comes from the life, never a wrong choice", () => {
  const d = (key: string, ageMonths: number, choice = "") => ({ key, ageMonths, choice });
  assert.equal(badgeMoment("scamRefused", { decisions: [d("card:dailyPayJob", 17 * 12 + 3, "問家人")] }), "17 歲，拒絕了日領 3,000 的打字工作");
  // Falling for it is never the moment.
  assert.equal(badgeMoment("scamRefused", { decisions: [d("card:dailyPayJob", 200, "先繳保證金")] }), "在人生裡拒絕了一次詐騙");
  assert.equal(badgeMoment("dca", { decisions: [d("dca:30", 23 * 12)] }), "23 歲，開始每個月定期定額");
  assert.equal(badgeMoment("debtFree", { decisions: [d("paid:1", 20 * 12), d("revolve:2", 24 * 12), d("paid:3", 25 * 12)] }), "25 歲，把循環中的卡債還清");
  assert.equal(badgeMoment("ef3", null), "存到三個月的緊急預備金");
  assert.equal(badgeMoment("nope", null), "");
});

// --- 徽章 notices on the 人生 home ---------------------------------------------------

test("badge notices: cards from rows, unknown ids dropped, the notice's words", () => {
  const story = { decisions: [{ key: "card:dailyPayJob", ageMonths: 17 * 12, choice: "滑掉" }] };
  assert.deepEqual(badgeCards([{ badge_id: "scamRefused" }, { badge_id: "gone" }], story), [
    { id: "scamRefused", label: "不上鉤", rarity: "common", moment: "17 歲，拒絕了日領 3,000 的打字工作" },
  ]);
  assert.equal(badgeNoticeTitle("不上鉤"), "你拿到徽章：不上鉤");
});

test("badge notices: the home and the action route carry them; opening one marks it seen", () => {
  const home = readFileSync(path.join(ROOT, "components/life/LifeHome.tsx"), "utf8");
  assert.match(home, /\/api\/badges\/seen/);
  assert.match(home, /BadgeShareSheet/);
  assert.match(home, /id: `badge:\$\{b\.id\}`/, "badge notices join the 通知 list");
  assert.match(home, /<PhoneNotice key=\{n\.id\} variant="row"/, "the notice uses the phone feed's own component");
  assert.match(readFileSync(path.join(ROOT, "app/api/life/action/route.ts"), "utf8"), /badgeNotices\(student\.id/);
  assert.match(readFileSync(path.join(ROOT, "app/(app)/(tabs)/life/page.tsx"), "utf8"), /badgeNotices\(student\.id/);
  const seen = readFileSync(path.join(ROOT, "app/api/badges/seen/route.ts"), "utf8");
  assert.match(seen, /markBadgeSeen\(student\.id/);
  assert.match(seen, /badgeById\(badgeId\)/);
});

// --- the server flows on a dev store --------------------------------------------------

/** Run a tests/support flow in a child process with its own throwaway dev store. */
function runFlow(file: string, done: RegExp) {
  const dir = mkdtempSync(path.join(tmpdir(), "groups-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, file)], {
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
    assert.match(run.stdout, done);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("group flows: limits, IP limits, rotate, leave, remove, archive, shapes (dev store)", () => {
  runFlow("tests/support/groupsFlow.ts", /groups flow: ok/);
});

test("badge notices: one per new badge, gone once opened, not back after a reset, none when the write failed (dev store)", () => {
  runFlow("tests/support/badgeNoticeFlow.ts", /badge notice flow: ok/);
});
