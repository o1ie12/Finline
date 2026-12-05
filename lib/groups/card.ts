/**
 * The weekly 組隊 card (Phase 3, `npm run board:card`): who counts, the goal
 * line, the top three, and the HTML the script screenshots. Pure; the rules
 * are tested in tests/groups.test.ts.
 *
 * A card carries a group's preset name, the week, nicknames, counted
 * station clears and 徽章 icons. Never a name, school, money, a test score
 * or a wrong answer.
 */

import { badgeById, taipeiWeekStart } from "@/lib/ledger/rules";

export interface CardMember {
  nickname: string;
  role: "owner" | "member" | "removed";
  joined_at: string;
  left_at: string | null;
  board_opt_out: boolean;
  /** Counted station clears in the week (score_events, counts = true). */
  clears: number;
  /** 徽章 ids earned in the week. */
  badges: string[];
}

export interface RankRow {
  place: number;
  nickname: string;
  clears: number;
  badges: string[];
}

export interface WeeklyCard {
  name: string;
  week: string;
  weekLabel: string;
  goal: string;
  /** Null under RANK_MIN members: no ranking at all. */
  ranking: RankRow[] | null;
  /** 「另外 N 人本週有進度」: members with progress not in the ranking (null when none or no ranking). */
  others: number | null;
}

/** Fewer counted members than this: no ranking, and the goal line is 達標 or 還差一點. */
export const RANK_MIN = 5;
export const RANK_PLACES = 3;
export const RANK_ROWS = 6;
export const PLAIN_LINE = "這週也來過一站吧";

/** The Monday 00:00 Taipei that starts the week, as an instant. */
export function weekStartsAt(week: string): Date {
  return new Date(`${week}T00:00:00+08:00`);
}

export function isMonday(week: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(week) && !Number.isNaN(weekStartsAt(week).getTime()) && taipeiWeekStart(weekStartsAt(week)) === week;
}

export function weekLabel(week: string): string {
  const start = weekStartsAt(week);
  const end = new Date(start.getTime() + 6 * 86400_000);
  const md = (d: Date) => {
    const [, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).split("-");
    return `${Number(m)} 月 ${Number(day)} 日`;
  };
  return `${md(start)} – ${md(end)}`;
}

/** Members the week counts: still in the group, not removed, and joined before the week began. */
export function countedMembers(members: readonly CardMember[], week: string): CardMember[] {
  const start = weekStartsAt(week).getTime();
  return members.filter((m) => m.role !== "removed" && m.left_at === null && new Date(m.joined_at).getTime() < start);
}

export function goalLine(counted: readonly CardMember[]): string {
  const n = counted.length;
  const k = counted.filter((m) => m.clears > 0).length;
  if (n >= RANK_MIN) return `本週 ${n} 人中 ${k} 人過了至少一站`;
  return k > 0 && k * 2 >= n ? "本週達標" : "本週還差一點";
}

export function weeklyCard(input: { name: string; kind: "class" | "friends"; week: string; members: readonly CardMember[] }): WeeklyCard {
  const counted = countedMembers(input.members, input.week);
  const base = { name: input.name, week: input.week, weekLabel: weekLabel(input.week), goal: goalLine(counted) };
  if (counted.length < RANK_MIN) return { ...base, ranking: null, others: null };
  // Opted-out members and a class group's owner (the teacher) are never ranked.
  const rankable = counted
    .filter((m) => m.clears > 0 && !m.board_opt_out && !(input.kind === "class" && m.role === "owner"))
    .sort((a, b) => b.clears - a.clears || a.nickname.localeCompare(b.nickname, "zh-Hant"));
  const ranking: RankRow[] = [];
  for (let i = 0; i < rankable.length && ranking.length < RANK_ROWS; i++) {
    // Ties share a place (1, 1, 3).
    const place = i > 0 && rankable[i].clears === rankable[i - 1].clears ? ranking[ranking.length - 1].place : i + 1;
    if (place > RANK_PLACES) break;
    ranking.push({ place, nickname: rankable[i].nickname, clears: rankable[i].clears, badges: rankable[i].badges.filter((b) => badgeById(b)) });
  }
  const others = counted.filter((m) => m.clears > 0).length - ranking.length;
  return { ...base, ranking, others: others > 0 ? others : null };
}

// --- the card as HTML (screenshotted by scripts/board-card.ts) ---------------------------------

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One character that names each 徽章 on the card's small medals (no emoji, no external art). */
export const MEDAL_MARK: Record<string, string> = { scamRefused: "拒", dca: "投", ef3: "存", debtFree: "債", chapterAll: "畢", allLines: "通" };

function medal(id: string): string {
  const b = badgeById(id);
  if (!b) return "";
  const dark = b.rarity === "legendary";
  return `<span class="medal${dark ? " dark" : ""}" title="${esc(b.label)}">${esc(MEDAL_MARK[id] ?? [...b.label][0])}</span>`;
}

export type CardFormat = "line" | "ig";
export const CARD_SIZE: Record<CardFormat, { width: number; height: number }> = {
  line: { width: 1080, height: 1080 },
  ig: { width: 1080, height: 1920 },
};

export function cardHtml(card: WeeklyCard, format: CardFormat, plain = false): string {
  const { width, height } = CARD_SIZE[format];
  const tall = format === "ig";
  const rows = (card.ranking ?? [])
    .map((r) => `<li><span class="place">${r.place}</span><span class="nick">${esc(r.nickname)}</span><span class="clears">${r.clears} 站</span><span class="badges">${r.badges.map(medal).join("")}</span></li>`)
    .join("");
  const body = plain
    ? `<p class="goal">${PLAIN_LINE}</p>`
    : `<p class="goal">${esc(card.goal)}</p>${rows ? `<ol class="rank">${rows}</ol>` : ""}${card.others ? `<p class="others">另外 ${card.others} 人本週有進度</p>` : ""}`;
  return `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;700;900&family=Barlow+Condensed:wght@600&display=block">
<style>
  html,body{margin:0;width:${width}px;height:${height}px;background:#f2f3f4;color:#14171a;font-family:"Noto Sans TC",sans-serif}
  body{box-sizing:border-box;padding:${tall ? 120 : 80}px 60px;display:flex}
  .card{flex:1;background:#fff;border-radius:48px;padding:${tall ? 96 : 72}px 80px;display:flex;flex-direction:column;gap:${tall ? 56 : 40}px;box-sizing:border-box}
  .head{display:flex;justify-content:space-between;align-items:baseline;gap:24px}
  .name{font:900 56px/1.2 "Noto Sans TC";margin:0}
  .week{font:500 32px/1.2 "Noto Sans TC";color:#5b636b;margin:0;white-space:nowrap}
  .goal{font:900 ${tall ? 92 : 76}px/1.2 "Noto Sans TC";margin:0;letter-spacing:-0.01em}
  .rank{list-style:none;margin:0;padding:0;display:grid;gap:20px}
  .rank li{display:grid;grid-template-columns:64px 1fr 120px 180px;align-items:center;gap:24px;font:700 44px/1.2 "Noto Sans TC"}
  .place{font:600 52px/1 "Barlow Condensed";color:#5b636b}
  .clears{font:500 36px/1 "Noto Sans TC";color:#5b636b;text-align:right}
  .badges{display:flex;gap:8px;justify-content:flex-end}
  .body{display:flex;flex-direction:column;gap:${tall ? 56 : 40}px;${tall ? "margin:auto 0;" : ""}}
  .medal{display:inline-grid;place-items:center;width:52px;height:52px;border-radius:50%;background:#e3eef0;color:#1d4e57;font:700 26px/1 "Noto Sans TC"}
  .medal.dark{background:#14171a;color:#fff}
  .others{font:500 38px/1.3 "Noto Sans TC";color:#5b636b;margin:0}
  .foot{margin-top:auto;font:600 34px/1 "Barlow Condensed";color:#5b636b;display:flex;gap:12px;align-items:baseline}
  .foot b{font:900 36px/1 "Noto Sans TC";color:#14171a}
</style></head><body><div class="card">
  <div class="head"><p class="name">${esc(card.name)}</p><p class="week">${esc(card.weekLabel)}</p></div>
  <div class="body">${body}</div>
  <div class="foot"><b>錢途</b>Finline</div>
</div></body></html>`;
}
