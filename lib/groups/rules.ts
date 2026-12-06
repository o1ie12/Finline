/**
 * 組隊 rules (docs/plan-groups.md, Phase 3, migration 31). Pure, shared by
 * the routes, the pages and the tests.
 *
 * What a group shows is only a generated nickname per member: never a name,
 * school, grade, access code, money, test score or a wrong answer. The
 * shapes at the end of this file are the only ones a route may return.
 * One exception, said on the class join page: the owner of a class group
 * downloads each member's 前測/後測 by nickname (lib/groups/export.ts).
 */

import { isValidAccessCodeShape } from "@/lib/accessCode";
import type { GroupMemberRow, GroupRow } from "@/lib/types";

// --- 組隊碼 ------------------------------------------------------------------------

export const JOIN_CODE = /^[A-Z]{3}-[0-9]{3}$/;
// No I or O: they read as 1 and 0 when a code is read out in class.
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

/** A new 組隊碼, KPX-482. `rand(n)` returns an integer in [0, n). */
export function generateJoinCode(rand: (n: number) => number): string {
  let s = "";
  for (let i = 0; i < 3; i++) s += CODE_LETTERS[rand(CODE_LETTERS.length)];
  s += "-";
  for (let i = 0; i < 3; i++) s += String(rand(10));
  return s;
}

/** The line every join form shows, and the answer to a login code typed there. */
export const NOT_LOGIN_CODE = "這是組隊碼，不是你的登入碼。登入碼不要給任何人。";
export const CODE_SHAPE_HELP = "組隊碼是三個英文字母加三個數字，像 KPX-482。";

export type CodeReading = { ok: true; code: string } | { ok: false; reason: "login_code" | "shape" };

/**
 * What was typed in the join form. A 組隊碼 in any case, with or without the
 * dash or spaces. Anything shaped like an access code is refused with
 * NOT_LOGIN_CODE and is never looked up, counted or logged.
 */
export function readJoinCode(input: unknown): CodeReading {
  if (typeof input !== "string") return { ok: false, reason: "shape" };
  const plain = input.toUpperCase().replace(/[\s\-–—_.]/g, "");
  const m = /^([A-Z]{3})([0-9]{3})$/.exec(plain);
  if (m) return { ok: true, code: `${m[1]}-${m[2]}` };
  if (isValidAccessCodeShape(plain)) return { ok: false, reason: "login_code" };
  return { ok: false, reason: "shape" };
}

// --- kinds, names, limits --------------------------------------------------------

export type GroupKind = "class" | "friends";
export const GROUP_KINDS: readonly GroupKind[] = ["class", "friends"];
export const KIND_LABEL: Record<GroupKind, string> = { class: "班級", friends: "朋友" };

/** Suggestions shown under the name box; the owner types the name. */
export const GROUP_NAMES: Record<GroupKind, readonly string[]> = {
  class: ["全班一起", "同班組隊", "班上的理財隊", "週會小隊"],
  friends: ["放學後", "午休小組", "週末練功", "一起存錢", "錢途小隊", "通勤小隊"],
};

export const GROUP_NAME_MAX = 12;

/** Never in a group name (checked after spaces are dropped and letters lowered). */
export const GROUP_NAME_BANNED = [
  "幹你", "幹拎", "靠北", "靠杯", "機掰", "雞掰", "雞巴", "智障", "白痴", "白癡", "垃圾", "廢物", "去死", "婊", "賤", "屎", "屌", "騷", "淫", "色情",
  "fuck", "shit", "bitch", "dick", "sex",
] as const;

export type GroupNameProblem = "empty" | "long" | "contact" | "word" | "preset";

export const GROUP_NAME_COPY: Record<GroupNameProblem, string> = {
  empty: "幫組隊取個名字。",
  long: `名字最多 ${GROUP_NAME_MAX} 個字。`,
  contact: "名字裡不能放連結、帳號或一串數字。",
  word: "換個名字吧，這個不適合。",
  preset: "班級組隊從這幾個名字裡選一個。",
};

/**
 * Phase F3: a class group's name is one of the presets, never typed (a
 * whole class sees it). A friend group's name is typed and cleaned.
 */
export function groupNameFor(kind: GroupKind, input: unknown): { ok: true; name: string } | { ok: false; problem: GroupNameProblem } {
  if (kind === "class") {
    return typeof input === "string" && GROUP_NAMES.class.includes(input) ? { ok: true, name: input } : { ok: false, problem: "preset" };
  }
  return cleanGroupName(input);
}

/** Phase F3: what a member who reported a friend group sees instead of its name. */
export const REPORTED_NAME = "已檢舉的組隊";
export const REPORT_COPY = {
  button: "檢舉這個組隊",
  ask: "這個組隊的名字不恰當嗎？",
  body: "檢舉之後，這個名字在你這裡會藏起來，檢舉會被記下來。開組隊的人不會知道是誰檢舉的。",
  confirm: "檢舉",
  done: "你檢舉了這個組隊的名字，它在你這裡已經藏起來。",
  unavailable: "現在沒辦法檢舉。可以先離開這個組隊，再告訴老師。",
} as const;

/**
 * A typed group name, cleaned: width folded, invisible characters dropped,
 * spaces collapsed. Refuses links, @handles, long digit runs (phone or
 * student numbers) and crude words; the name is shown on the join page.
 */
export function cleanGroupName(input: unknown): { ok: true; name: string } | { ok: false; problem: GroupNameProblem } {
  if (typeof input !== "string") return { ok: false, problem: "empty" };
  const name = input
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!name) return { ok: false, problem: "empty" };
  if ([...name].length > GROUP_NAME_MAX) return { ok: false, problem: "long" };
  const flat = name.toLowerCase().replace(/[\s._\-]/g, "");
  if (/https?:|www|\.(com|tw|net|org|io)\b|@|line\.me/i.test(name) || /[0-9]{4,}/.test(flat)) return { ok: false, problem: "contact" };
  if (GROUP_NAME_BANNED.some((w) => flat.includes(w))) return { ok: false, problem: "word" };
  return { ok: true, name };
}

export const GROUP_LIMITS = { class: 1, friends: 2, owned: 3 } as const;
export const DEFAULT_MAX_MEMBERS = 30;

export function isGroupKind(v: unknown): v is GroupKind {
  return v === "class" || v === "friends";
}

// --- where the link came from ---------------------------------------------------------

export type JoinVia = "line" | "ig" | "copy" | "code";

export function readVia(v: unknown): JoinVia {
  return v === "line" || v === "ig" || v === "copy" ? v : "code";
}

export function joinPath(code: string, via?: Exclude<JoinVia, "code">): string {
  return `/join/${code}${via ? `?via=${via}` : ""}`;
}

/** LINE's own share screen: the message is the text and the link, nothing else. */
export function lineShareUrl(link: string, groupName: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(`來錢途和我組隊「${groupName}」：${link}`)}`;
}

// --- nicknames ---------------------------------------------------------------------------

/**
 * 形容詞 + 動物, both hand-checked: no body, weight, looks, intelligence,
 * family or money words; no animal that is also an insult (豬, 狗, 雞, 鴨,
 * 龜, 猴, 驢, 鼠, 蛇) or that teases (河馬, 樹懶); no colour that could be
 * read as skin. tests/groups.test.ts checks every combination against BANNED.
 */
export const NICK_ADJECTIVES = [
  "安靜", "勇敢", "認真", "好奇", "開朗", "沉穩", "溫和", "熱心", "專注", "自在", "悠閒",
  "謹慎", "果斷", "樂觀", "耐心", "友善", "細心", "爽朗", "踏實", "從容", "堅定", "活潑",
] as const;
export const NICK_ANIMALS = [
  "石虎", "穿山甲", "帝雉", "山羌", "藍鵲", "綠繡眼", "雲雀", "飛魚", "水獺", "梅花鹿",
  "海豚", "鯨魚", "企鵝", "貓頭鷹", "刺蝟", "浣熊", "熊貓", "狐獴", "翠鳥", "雲豹",
] as const;

/** Never part of a nickname. */
export const BANNED_NICK_PARTS = [
  // body, weight, looks
  "胖", "瘦", "肥", "醜", "美", "帥", "矮", "高", "壯", "腿", "臉", "胸", "毛",
  // intelligence
  "笨", "蠢", "傻", "呆", "聰明", "智", "憨", "廢",
  // family
  "爸", "媽", "爹", "娘", "兒", "孫", "爺", "奶",
  // insults, crude
  "豬", "狗", "雞", "鴨", "龜", "猴", "驢", "鼠", "蛇", "蟲", "屎", "賤", "騷", "色", "死", "殺", "魯", "宅",
  // skin colour, money, losing
  "黑", "白", "錢", "窮", "富", "輸", "懶", "慢",
] as const;

export const NICKNAME_COUNT = NICK_ADJECTIVES.length * NICK_ANIMALS.length;

export function nicknameAt(i: number): string {
  const n = ((i % NICKNAME_COUNT) + NICKNAME_COUNT) % NICKNAME_COUNT;
  return `${NICK_ADJECTIVES[n % NICK_ADJECTIVES.length]}${NICK_ANIMALS[Math.floor(n / NICK_ADJECTIVES.length)]}`;
}

/** A nickname not taken in the group (case-free), or null if every one is. */
export function freeNickname(taken: Iterable<string>, rand: (n: number) => number, avoid?: string): string | null {
  const used = new Set([...taken].map((t) => t.toLowerCase()));
  if (avoid) used.add(avoid.toLowerCase());
  const start = rand(NICKNAME_COUNT);
  for (let k = 0; k < NICKNAME_COUNT; k++) {
    const nick = nicknameAt(start + k * 7919);
    if (!used.has(nick.toLowerCase())) return nick;
  }
  return null;
}

// --- the shapes a route may return ------------------------------------------------------------

export interface PublicMember {
  nickname: string;
  /** This is the student asking. */
  you: boolean;
  owner: boolean;
}

export interface GroupView {
  id: string;
  name: string;
  kind: GroupKind;
  code: string;
  memberCount: number;
  maxMembers: number;
  youAreOwner: boolean;
  /** You chose to stay off the weekly card's ranking (you still count in 「另外 N 人」). */
  youOptedOut: boolean;
  /** Phase F3: a member (not the owner) of a friend group may report its name. */
  canReport: boolean;
  /** You reported it: the name is hidden for you. */
  youReported: boolean;
  members: PublicMember[];
  /** Phase H: the owner turned the weekly board on. */
  boardOn: boolean;
  /** This week's board when it is on; null otherwise. */
  board: GroupBoard | null;
}

/**
 * The in-app weekly board (Phase H): the weekly card's rules
 * (lib/groups/card.ts) for the current Taipei week. Nicknames, counted
 * station clears and 徽章 only.
 */
export interface GroupBoard {
  weekLabel: string;
  goal: string;
  /** Members the week counts (in the group since before Monday). */
  counted: number;
  /** badges: the 徽章 names earned this week (labels, not ids). */
  ranking: { place: number; nickname: string; clears: number; badges: string[] }[] | null;
  others: number | null;
}

export const BOARD_COPY = {
  title: "本週看板",
  on: "打開每週看板",
  off: "關掉每週看板",
  ownerOff: "打開之後，每個成員都會在這裡看到本週的進度：幾個人過了一站，五人以上再列前三名。只用暱稱和過了幾站。",
  newWeek: "這週才加入的人，從下週一開始算。",
  rule: "每週一重新開始。只算計分的站，一天最多三站。",
} as const;

export interface GroupListItem {
  id: string;
  name: string;
  kind: GroupKind;
  memberCount: number;
  youAreOwner: boolean;
  yourNickname: string;
}

/** What /join/<code> shows to someone not in the group. */
export interface JoinPreview {
  name: string;
  kind: GroupKind;
  memberCount: number;
  full: boolean;
}

/** A group as its member sees it: nicknames and the 組隊碼, never a student id. */
export function viewOfGroup(group: GroupRow, me: GroupMemberRow, members: readonly GroupMemberRow[], reported = false, board: GroupBoard | null = null): GroupView {
  return {
    id: group.id,
    name: reported ? REPORTED_NAME : group.name,
    kind: group.kind,
    code: group.join_code,
    memberCount: members.length,
    maxMembers: group.max_members,
    youAreOwner: me.role === "owner",
    youOptedOut: me.board_opt_out,
    canReport: group.kind === "friends" && me.role !== "owner",
    youReported: reported,
    members: members.map((x) => ({ nickname: x.nickname, you: x.student_id === me.student_id, owner: x.role === "owner" })),
    boardOn: group.board_enabled,
    board: group.board_enabled ? board : null,
  };
}

export function listItemOf(group: GroupRow, me: GroupMemberRow, memberCount: number, reported = false): GroupListItem {
  return { id: group.id, name: reported ? REPORTED_NAME : group.name, kind: group.kind, memberCount, youAreOwner: me.role === "owner", yourNickname: me.nickname };
}

export function previewOf(group: GroupRow, memberCount: number): JoinPreview {
  return { name: group.name, kind: group.kind, memberCount, full: memberCount >= group.max_members };
}

/** Every key a group response may carry, at any depth. tests/groups.test.ts holds responses to it. */
export const ALLOWED_RESPONSE_KEYS = new Set([
  "id", "name", "kind", "code", "memberCount", "maxMembers", "youAreOwner", "youOptedOut", "canReport", "youReported", "members", "nickname", "you", "owner",
  "yourNickname", "groups", "group", "full", "preview", "error", "message", "ok", "link", "limits", "class", "friends", "owned",
  // Phase H: the weekly board.
  "boardOn", "board", "weekLabel", "goal", "counted", "ranking", "place", "clears", "badges", "others",
]);

// --- join and create outcomes -----------------------------------------------------------------

export type JoinOutcome = "joined" | "already" | "archived" | "removed" | "full" | "limit_class" | "limit_friends" | "nickname_taken";
export type CreateRefusal = "limit_owned" | "limit_class" | "limit_friends" | "code_taken";

export const GROUP_COPY: Record<Exclude<JoinOutcome, "joined" | "already" | "nickname_taken"> | Exclude<CreateRefusal, "code_taken"> | "not_found" | "too_many", string> = {
  archived: "這個組隊已經關閉了。",
  removed: "你已被移出這個隊伍",
  full: "這個組隊人數已滿。",
  limit_class: "你已經在一個班級組隊裡了。一個人最多一個班級組隊。",
  limit_friends: "你已經在兩個朋友組隊裡了。先離開一個，才能再加入。",
  limit_owned: "你已經開了三個組隊。先關閉一個，才能再開。",
  not_found: "找不到這個組隊碼。檢查一下有沒有打錯。",
  too_many: "試太多次了，請 15 分鐘後再試。",
};
