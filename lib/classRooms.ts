/**
 * Class-mode room rules (spec 12 TCH-5). Pure, so each rule is tested
 * without a database or a clock: the code alphabet, when a room counts as
 * open, how many a host may keep open, the join limits, and the room's
 * results (percent correct per question, the median score). A quiz counts
 * correct answers only: no speed, and no ranking of students. Results never
 * involve money: a quiz room has none, and the 人生賽局 round ranks by
 * 財務健康分 (lib/lifeGame/class.ts).
 */
import type { ClassParticipant, ClassRoom } from "./types";

/** No 0, O, 1 or I: a code is read off a projector and typed on a phone. */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

/** `randomIndex(n)` returns an integer in [0, n) from a cryptographic source (node:crypto randomInt on the server). */
export function generateRoomCode(randomIndex: (n: number) => number): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[randomIndex(ROOM_CODE_ALPHABET.length)];
  return code;
}

export const MAX_OPEN_ROOMS = 3;
/** D16 (2026-12-06): 48 hours idle, so a code made the night before still works in class. */
export const ROOM_IDLE_MS = 48 * 60 * 60 * 1000;

/**
 * Phase H: a teacher keeps a quiz room's code for the term. A kept room
 * stays open until keep_until (migration-35) however long it sits unused,
 * and can run another round on the same code. 120 days covers a semester.
 */
export const KEEP_DAYS = 120;
export const KEEP_MS = KEEP_DAYS * 24 * 60 * 60 * 1000;
export function keepUntil(now: Date): string {
  return new Date(now.getTime() + KEEP_MS).toISOString();
}
export function isKept(room: Pick<ClassRoom, "keep_until">, now: Date): boolean {
  return !!room.keep_until && new Date(room.keep_until).getTime() > now.getTime();
}

type RoomClock = Pick<ClassRoom, "status" | "created_at" | "started_at" | "last_active_at" | "keep_until">;

/** The last time anything happened in the room. Rooms from before migration-27 fall back to when they started or were made. */
export function roomLastActive(room: RoomClock): number {
  const times = [room.last_active_at, room.started_at, room.created_at].map((t) => (t ? new Date(t).getTime() : NaN)).filter(Number.isFinite);
  return times.length ? Math.max(...times) : 0;
}

/** Open: not ended by its host, and used within the last 48 hours, or kept for the term (Phase H). */
export function isRoomOpen(room: RoomClock, now: Date): boolean {
  if (room.status === "finished") return false;
  return isKept(room, now) || now.getTime() - roomLastActive(room) <= ROOM_IDLE_MS;
}

export const JOIN_WINDOW_MS = 10 * 60 * 1000;
/**
 * Wrong codes in 10 minutes before the next try is refused: 10 from one
 * device (its cookie), 50 from one network address. A whole class shares
 * its school's address, so that limit is the looser one; a single phone
 * guessing codes is stopped by the first.
 */
export const JOIN_MAX_WRONG_DEVICE = 10;
export const JOIN_MAX_WRONG_IP = 50;

/** `wrongAt` are the times of earlier wrong tries by one device or one address; `max` is that kind's limit. */
export function joinBlocked(wrongAt: number[], now: number, max: number): boolean {
  return wrongAt.filter((t) => now - t < JOIN_WINDOW_MS).length >= max;
}

export interface RoomResults {
  /** How many have handed in. */
  submitted: number;
  /** Percent of them who got each question right, 0 to 100; null when nobody's answers are recorded. */
  percent: (number | null)[];
  /** The median score of those who handed in; null before anyone has. */
  median: number | null;
}

/** The room's results for the class screen. By question and by the middle score, never by who has the most of anything. */
export function roomResults(participants: Pick<ClassParticipant, "score" | "submitted_at" | "answers">[], questions: number): RoomResults {
  const done = participants.filter((p) => p.submitted_at);
  const scores = done.map((p) => p.score).sort((a, b) => a - b);
  const mid = Math.floor(scores.length / 2);
  const median = scores.length ? (scores.length % 2 ? scores[mid] : (scores[mid - 1] + scores[mid]) / 2) : null;
  const marked = done.filter((p) => Array.isArray(p.answers) && p.answers.length === questions);
  const percent = Array.from({ length: questions }, (_, i) => (marked.length ? Math.round((marked.filter((p) => p.answers![i] === true).length / marked.length) * 100) : null));
  return { submitted: done.length, percent, median };
}

/** The copy the spec fixes for these states. */
export const CLASS_COPY = {
  tooManyRooms: "你已經有 3 個房間開著。先關掉一個再開新的。",
  closeRoom: "關閉房間",
  roomClosed: "這個房間已經關閉，請跟老師要新的代碼。",
  tooManyTries: "試太多次了，請 10 分鐘後再試。",
  guide: "課堂使用說明",
  keep: "整學期保留這個代碼",
  keepHint: "保留之後，同一組代碼可以用到學期結束，每次上課再開一輪。沒保留的房間 48 小時沒人用就會關閉。",
  keptUntil: "保留到",
  again: "用同一組代碼再開一輪",
  againAsk: "再開一輪嗎？",
  againBody: "這一輪的作答會清掉，學生用同一組代碼重新加入。",
  myRooms: "保留中的房間",
  open: "打開",
  keepUnavailable: "現在還不能保留代碼。",
} as const;
