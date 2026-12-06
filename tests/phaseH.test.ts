/**
 * Master fix Phase H (2026-12-06): one 路線 page for /lines, /map and
 * /transfer (H1), kept class codes (H2, migration 35) and the 組隊 weekly
 * board in the app (H3).
 *
 * Run: NEXT_PUBLIC_LIFE_MAIN=1 npx tsx --test tests/phaseH.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { CLASS_COPY, KEEP_DAYS, MAX_OPEN_ROOMS, ROOM_IDLE_MS, isKept, isRoomOpen, keepUntil } from "@/lib/classRooms";
import { ALLOWED_RESPONSE_KEYS, BOARD_COPY } from "@/lib/groups/rules";
import { LINE_SLUGS } from "@/lib/lines";
import type { ProgramCourse } from "@/lib/programView";
import { readRouteView, routeMapLines, transferRows } from "@/lib/routeMap";
import { TRANSFER_STATIONS } from "@/lib/transferStations";

const ROOT = path.resolve(__dirname, "..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");

function course(slug: string, state: ProgramCourse["state"], done: number, modules = 3): ProgramCourse {
  return {
    slug,
    name: slug,
    state,
    done,
    modules,
    vars: {},
    nextHref: state === "started" ? `/line/${slug}/station/${done + 1}` : null,
    next: state === "started" ? { index: done + 1, title: "x", minutes: 10 } : null,
  } as unknown as ProgramCourse;
}

test("H1: one 路線 page; the view is a link; /transfer comes to it", () => {
  assert.equal(readRouteView("map"), "map");
  assert.equal(readRouteView(undefined), "list");
  assert.equal(readRouteView("network"), "list");

  const hub = read("components/route/RouteHub.tsx");
  assert.match(hub, /href=\{`\$\{path\}\?view=map`\}/, "the network view is a plain link");
  assert.match(hub, /id="transfer"/, "轉乘站 are on the page");
  for (const page of ["app/(site)/lines/page.tsx", "app/(app)/(tabs)/map/page.tsx"]) {
    const src = read(page);
    assert.match(src, /<RouteHub /, `${page} is the 路線 page`);
    assert.match(src, /readRouteView/);
  }
  assert.match(read("app/(app)/(tabs)/map/page.tsx"), /fit="board"/, "the 課程 board keeps its own edge");
  const transfer = read("app/(game)/transfer/page.tsx");
  assert.match(transfer, /redirect\([\s\S]*\/map#transfer/);
  assert.match(transfer, /\/lines#transfer/);
  assert.doesNotMatch(read("app/sitemap.ts"), /["'`]\/transfer["'`]/, "/transfer is no longer its own page in the sitemap");
  assert.match(read("components/SiteFooter.tsx"), /\/lines#transfer/);
  // each transfer station keeps its own page
  assert.ok(read("app/(game)/transfer/[id]/page.tsx").length > 0);
});

test("H1: the network has one line per course and one dot per module", () => {
  const courses = LINE_SLUGS.map((s, i) => (i === 0 ? course(s, "done", 3) : i === 1 ? course(s, "started", 1) : course(s, "new", 0)));
  const lines = routeMapLines(courses);
  assert.equal(lines.length, LINE_SLUGS.length);
  assert.ok(lines[0].stations.every((st) => st.status === "done"));
  assert.equal(lines[0].progress, "完成");
  const started = lines[1].stations;
  assert.equal(started[0].status, "done");
  assert.equal(started[1].status, "current");
  assert.equal(started[1].href, `/line/${LINE_SLUGS[1]}/station/2`, "the ringed dot continues the course");
  assert.ok(started.slice(2).every((st) => st.status === "todo"));
  assert.ok(lines.slice(2).every((l) => l.stations.every((st) => st.status === "todo" && st.href === `/line/${l.slug}`)));
  for (const l of lines) assert.ok(l.stations.at(-1)!.terminal, `${l.slug} ends on its final module`);
});

test("H1: a transfer station unlocks when both of its lines are done", () => {
  assert.ok(TRANSFER_STATIONS.length > 0);
  const none = transferRows(LINE_SLUGS.map((s) => course(s, "new", 0)));
  assert.equal(none.length, TRANSFER_STATIONS.length);
  assert.ok(none.every((r) => !r.unlocked && r.hint?.startsWith("完成")));
  const t = TRANSFER_STATIONS[0];
  const half = transferRows(LINE_SLUGS.map((s) => course(s, s === t.lineA ? "done" : "new", 0)));
  assert.equal(half.find((r) => r.id === t.id)!.unlocked, false);
  const both = transferRows(LINE_SLUGS.map((s) => course(s, s === t.lineA || s === t.lineB ? "done" : "new", 0)));
  const row = both.find((r) => r.id === t.id)!;
  assert.equal(row.unlocked, true);
  assert.equal(row.hint, null);
});

test("H2: a kept room stays open past 48 hours until its date; finishing still closes it", () => {
  const now = new Date("2027-03-01T08:00:00+08:00");
  assert.equal(KEEP_DAYS, 120);
  const until = keepUntil(now);
  assert.equal(new Date(until).getTime() - now.getTime(), 120 * 86400_000);
  const old = new Date(now.getTime() - ROOM_IDLE_MS - 60_000).toISOString();
  const base = { status: "waiting" as const, created_at: old, started_at: null, last_active_at: old };
  assert.equal(isRoomOpen({ ...base, keep_until: null }, now), false, "an ordinary room closes after 48 hours");
  assert.equal(isRoomOpen({ ...base, keep_until: until }, now), true, "a kept one does not");
  assert.equal(isRoomOpen({ ...base, keep_until: new Date(now.getTime() - 1).toISOString() }, now), false, "a keep that ran out is ordinary again");
  assert.equal(isRoomOpen({ ...base, keep_until: until, status: "finished" }, now), false, "a finished round is closed until it runs again");
  assert.equal(isKept({ keep_until: until }, now), true);
  assert.equal(isKept({ keep_until: undefined }, now), false, "a room from before migration 35");
  assert.equal(MAX_OPEN_ROOMS, 3);
  for (const k of ["keep", "keepHint", "keptUntil", "again", "againAsk", "againBody", "myRooms", "open", "keepUnavailable"] as const) assert.ok(CLASS_COPY[k], k);

  // wiring: the routes need the host, the host UI offers keep and another round
  for (const r of ["keep", "again", "mine"]) assert.match(read(`app/api/class/${r}/route.ts`), /requireHost\(\)/, `/api/class/${r} needs the host`);
  const host = read("components/class/QuizHost.tsx");
  assert.match(host, /\/api\/class\/keep/);
  assert.match(host, /\/api\/class\/again/);
  assert.match(host, /\/api\/class\/mine/);
  // only quiz rooms are kept, on the database too
  assert.match(read("lib/db.ts"), /update\(\{ keep_until: until \}\)[^;]*\.eq\("kind", "quiz"\)/);
});

test("H2: migration 35 is additive with a down file, and the harness runs it", () => {
  const up = read("supabase/migration-35-class-room-keep.sql");
  const down = read("supabase/migration-35-class-room-keep-down.sql");
  assert.match(up, /add column if not exists keep_until timestamptz/);
  assert.doesNotMatch(up, /drop |create policy/i);
  assert.match(down, /drop index if exists public\.class_rooms_host_kept_idx/);
  assert.match(down, /drop column if exists keep_until/);
  const harness = read("supabase/test/run-redesign-migrations.sh");
  assert.match(harness, /migration-35-class-room-keep\.sql/);
  assert.match(harness, /migration-35-class-room-keep-down\.sql/);
});

test("H3: the board is the owner's choice and shows nicknames and counts only", () => {
  assert.equal(BOARD_COPY.title, "本週看板");
  for (const k of ["boardOn", "board", "weekLabel", "goal", "counted", "ranking", "place", "clears", "badges", "others"]) assert.ok(ALLOWED_RESPONSE_KEYS.has(k), k);
  for (const k of ["student_id", "studentId", "school", "access_code"]) assert.equal(ALLOWED_RESPONSE_KEYS.has(k), false, k);
  const server = read("lib/groups/server.ts");
  assert.match(server, /case "boardOn":\s*case "boardOff":/);
  assert.match(server, /group\.board_enabled \? await boardOf/);
  // the client never imports the ledger's server rules (node:crypto)
  assert.doesNotMatch(read("components/groups/GroupDetail.tsx"), /lib\/ledger\/rules/);
});

test("H2 + H3 on the dev store", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "phase-h-flow-"));
  try {
    mkdirSync(path.join(dir, "node_modules/server-only"), { recursive: true });
    writeFileSync(path.join(dir, "node_modules/server-only/index.js"), "module.exports = {};\n");
    writeFileSync(path.join(dir, "node_modules/server-only/package.json"), '{"name":"server-only","main":"index.js"}\n');
    const run = spawnSync(process.execPath, ["--import", path.join(ROOT, "node_modules/tsx/dist/loader.mjs"), path.join(ROOT, "tests/support/phaseHFlow.ts")], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, NODE_PATH: path.join(dir, "node_modules"), NODE_ENV: "test", USE_DEV_STORE: "1", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", TSX_TSCONFIG_PATH: path.join(ROOT, "tsconfig.json") },
      timeout: 120_000,
    });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    assert.match(run.stdout, /PHASE_H_FLOW_OK/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
