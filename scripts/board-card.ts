/**
 * 組隊 Phase 3: the weekly card for one group, made locally and shared by
 * hand. Never deployed, never posted by the app:
 *
 *   npm run board:card -- --group KPX-482 --week 2027-01-04
 *   npm run board:card -- --group KPX-482 --week 2027-01-04 --plain
 *
 * --week is the Monday the week starts (Taipei). Writes two PNGs to
 * board-cards/ (git-ignored): <code>-<week>-line.png (1080 x 1080) and
 * <code>-<week>-ig.png (1080 x 1920). --plain makes the control card: the
 * group's name, the week and 「這週也來過一站吧」, nothing about anyone.
 *
 * Reads with the service-role key (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * from the environment or .env.local). It never reads the students table:
 * the card shows nicknames, counted clears and 徽章 only. The rules are in
 * lib/groups/card.ts (tests/groups.test.ts); the browser is the same
 * Playwright screenshot as scripts/render-share-images.mjs, on installed Chrome.
 */

import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { CARD_SIZE, cardHtml, isMonday, weekStartsAt, weeklyCard, type CardFormat, type CardMember } from "../lib/groups/card";
import { readJoinCode } from "../lib/groups/rules";

/** The only columns this script reads, by table. tests/groups.test.ts checks this list. */
export const COLUMNS = {
  groups: "id, name, kind, archived_at",
  group_members: "student_id, nickname, role, joined_at, left_at, board_opt_out",
  score_events: "student_id",
  student_badges: "student_id, badge_id",
} as const;

type MemberRow = Omit<CardMember, "clears" | "badges"> & { student_id: string };

function arg(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

function client() {
  const file = path.join(process.cwd(), ".env.local");
  if (!process.env.SUPABASE_URL && existsSync(file)) process.loadEnvFile(file);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (or in .env.local).");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function main() {
  const argv = process.argv.slice(2);
  const code = readJoinCode(arg(argv, "--group"));
  const week = arg(argv, "--week") ?? "";
  const plain = argv.includes("--plain");
  if (!code.ok) throw new Error("--group takes a 組隊碼, like KPX-482");
  if (!isMonday(week)) throw new Error("--week takes the Monday the week starts, YYYY-MM-DD");

  const db = client();
  const g = await db.from("groups").select(COLUMNS.groups).eq("join_code", code.code).maybeSingle();
  if (g.error) throw new Error(`groups: ${g.error.message} (is migration 31 applied?)`);
  if (!g.data) throw new Error(`no group with the code ${code.code}`);
  const group = g.data as { id: string; name: string; kind: "class" | "friends"; archived_at: string | null };

  let members: CardMember[] = [];
  if (!plain) {
    const m = await db.from("group_members").select(COLUMNS.group_members).eq("group_id", group.id);
    if (m.error) throw new Error(`group_members: ${m.error.message}`);
    const rows = (m.data ?? []) as MemberRow[];
    const ids = rows.map((r) => r.student_id);
    const start = weekStartsAt(week);
    const end = new Date(start.getTime() + 7 * 86400_000);
    const [ev, bd] = await Promise.all([
      db.from("score_events").select(COLUMNS.score_events).in("student_id", ids).eq("kind", "station_clear").eq("counts", true).eq("week_start", week),
      db.from("student_badges").select(COLUMNS.student_badges).in("student_id", ids).gte("earned_at", start.toISOString()).lt("earned_at", end.toISOString()),
    ]);
    if (ev.error) throw new Error(`score_events: ${ev.error.message}`);
    if (bd.error) throw new Error(`student_badges: ${bd.error.message}`);
    const clears = new Map<string, number>();
    for (const e of (ev.data ?? []) as { student_id: string }[]) clears.set(e.student_id, (clears.get(e.student_id) ?? 0) + 1);
    const badges = new Map<string, string[]>();
    for (const b of (bd.data ?? []) as { student_id: string; badge_id: string }[]) badges.set(b.student_id, [...(badges.get(b.student_id) ?? []), b.badge_id]);
    members = rows.map(({ student_id, ...r }) => ({
      ...r,
      clears: clears.get(student_id) ?? 0,
      badges: badges.get(student_id) ?? [],
    }));
  }

  const card = weeklyCard({ name: group.name, kind: group.kind, week, members });
  const dir = path.join(process.cwd(), "board-cards");
  mkdirSync(dir, { recursive: true });
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    for (const format of ["line", "ig"] as CardFormat[]) {
      await page.setViewportSize(CARD_SIZE[format]);
      await page.setContent(cardHtml(card, format, plain));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const file = path.join(dir, `${code.code}-${week}${plain ? "-plain" : ""}-${format}.png`);
      await page.screenshot({ path: file });
      console.log(file);
    }
  } finally {
    await browser.close();
  }
  if (group.archived_at) console.log("note: this group is archived");
}

if (process.argv[1] && /board-card\.ts$/.test(process.argv[1])) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
