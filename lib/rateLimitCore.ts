import { createHmac } from "node:crypto";

/**
 * The pure half of lib/rateLimit.ts: the limits, their windows and keys. No
 * I/O and no "server-only", so tests can import it.
 */

export interface Limit {
  name: string;
  windowMs: number;
  max: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Wrong access codes from one network address in 15 minutes: the code form,
 * the code cookie and link-by-code all count here. 30, not 10: a class signs
 * in from one school address, and a few typos each must not lock the room
 * out (the class-join limit allows 50 for the same reason). 30 tries per 15
 * minutes is under 3,000 a day against 887 million possible codes.
 */
export const LOGIN_FAILS_PER_IP: Limit = { name: "login-ip", windowMs: 15 * MINUTE, max: 30 };
/** Wrong tries on one code in 15 minutes (link-by-code: a code that exists but belongs to another Google account). */
export const LOGIN_FAILS_PER_CODE: Limit = { name: "login-code", windowMs: 15 * MINUTE, max: 10 };
/**
 * Wrong access codes from the whole site in an hour (rebuild Phase 2, with
 * NEXT_PUBLIC_TABS_V2). The per-address limit does nothing against guesses
 * spread over many addresses; this one caps them all together. Past it, no
 * code is looked up, right or wrong, until the hour ends: the code form,
 * link-by-code and the code cookie. A session that carries the signed fs_uid
 * cookie is not a code lookup and stays signed in. 300 an hour is 7,200
 * guesses a day against 887 million 6-character codes; a school day's honest
 * typos are far under it.
 */
export const LOGIN_FAILS_SITE: Limit = { name: "login-all", windowMs: HOUR, max: 300 };
/** The one subject a site-wide limit counts. */
export const SITE = "all";
/** New accounts from one network address in an hour. A class signs up from one address, so the 人生 guest path (no account) is the way in for a whole room. */
export const SIGNUPS_PER_IP: Limit = { name: "signup-ip", windowMs: HOUR, max: 5 };
/** AI coach replies one student may ask for in a Taiwan day. */
export const COACH_PER_STUDENT: Limit = { name: "coach-student", windowMs: DAY, max: 20 };
/** 組隊: 組隊碼 that matched no open group, per address (as wrong class codes are). */
export const GROUP_CODE_MISSES_PER_IP: Limit = { name: "group-miss-ip", windowMs: 15 * MINUTE, max: 20 };
/** 組隊: joins per address. A whole class joins from one school address, so it is high. */
export const GROUP_JOINS_PER_IP: Limit = { name: "group-join-ip", windowMs: HOUR, max: 120 };
/** 換一組代碼 (Phase G2): a few a day per student is plenty; more is someone playing with the button. */
export const CODE_CHANGES_PER_STUDENT: Limit = { name: "code-change", windowMs: DAY, max: 3 };
/** Product events (user-flow spec A3) per anonymous visitor: a ping a minute and a few taps is far under this. */
export const EVENTS_PER_ANON: Limit = { name: "events-anon", windowMs: 10 * MINUTE, max: 120 };
/** 設定's home switch (人生 / 課程) per student. */
export const HOME_CHANGES_PER_STUDENT: Limit = { name: "home-change", windowMs: HOUR, max: 20 };
/** AI coach replies for the whole site in a Taiwan day; COACH_DAILY_CAP overrides. */
export function coachGlobal(): Limit {
  const env = Number(process.env.COACH_DAILY_CAP);
  return { name: "coach-all", windowMs: DAY, max: Number.isFinite(env) && env > 0 ? Math.floor(env) : 500 };
}

// Taiwan is UTC+8 all year: windows (days above all) start at Taiwan midnight.
const TAIWAN_OFFSET = 8 * HOUR;

export function windowStart(limit: Limit, now: number = Date.now()): Date {
  return new Date(Math.floor((now + TAIWAN_OFFSET) / limit.windowMs) * limit.windowMs - TAIWAN_OFFSET);
}

// The service role key is a secret every server already has; RATE_LIMIT_SECRET
// overrides it. Local dev has neither and uses a fixed value (nothing leaves
// the machine there).
function secret(): string {
  return process.env.RATE_LIMIT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "finline-rate-limit-local";
}

export function limitKey(limit: Limit, subject: string): string {
  return `${limit.name}:${createHmac("sha256", secret()).update(subject).digest("hex").slice(0, 40)}`;
}

/** The visitor's address as the platform reports it (Vercel sets x-forwarded-for; the first entry is the client). */
export function clientAddress(h: Headers): string {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Seconds until the limit's window ends, for Retry-After. */
export function retryAfterSeconds(limit: Limit, now: number = Date.now()): number {
  return Math.max(1, Math.ceil((windowStart(limit, now).getTime() + limit.windowMs - now) / 1000));
}

/** The words a student sees on a 429. */
export const TOO_MANY_TRIES = "試太多次了，請 15 分鐘後再試。";
export const CODE_LOGIN_PAUSED = "現在暫時不能用代碼登入，請一小時後再試。";

/**
 * Which limit shuts code login, given the two counts: the address's own
 * first (its message names 15 minutes), then the site's. Pure.
 */
export function shutBy(addressCount: number, siteCount: number, siteOn: boolean): Limit | null {
  if (addressCount >= LOGIN_FAILS_PER_IP.max) return LOGIN_FAILS_PER_IP;
  if (siteOn && siteCount >= LOGIN_FAILS_SITE.max) return LOGIN_FAILS_SITE;
  return null;
}

/** The words for the limit that shut it. */
export function shutMessage(limit: Limit): string {
  return limit.name === LOGIN_FAILS_SITE.name ? CODE_LOGIN_PAUSED : TOO_MANY_TRIES;
}
export const TOO_MANY_SIGNUPS = "這個網路這一小時已經建立太多帳號了，請稍後再試，或先用訪客身分開始你的人生。";
