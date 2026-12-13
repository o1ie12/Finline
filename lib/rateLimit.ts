import "server-only";
import { headers } from "next/headers";
import { rateLimitCount, rateLimitHit } from "@/lib/db";
import { TABS_V2 } from "@/lib/flags";
import { LOGIN_FAILS_PER_IP, LOGIN_FAILS_SITE, SITE, clientAddress, limitKey, shutBy, windowStart, type Limit } from "@/lib/rateLimitCore";

/**
 * Rate limits that hold across serverless instances (pre-pilot Phase 3).
 *
 * The counters are rows in Postgres (migration-29: `rate_limit_hits` and the
 * atomic `rate_limit_hit()`), reached with the service role like every other
 * table. Chosen over Upstash because the project already runs on Supabase:
 * no new account, no new secret, and the counts sit beside the data they
 * protect. The cost is one small indexed query per limited request.
 *
 * Fixed windows: a limit counts hits from the start of its window (Taiwan
 * time for days). At a window's edge a visitor can get up to twice the limit
 * in a short stretch; for the limits below that is acceptable.
 *
 * Without counters (the dev store, or a Supabase database where migration-29
 * is not applied yet) the limits let requests through and log a warning
 * once. In local dev they count in this process, so the 429 path can still
 * be tried; production never counts in memory.
 *
 * Nothing stored is the raw value: a key is the limit's name and an HMAC of
 * what it counts (an address, a code, a student id).
 */

export {
  CODE_CHANGES_PER_STUDENT,
  COACH_PER_STUDENT,
  EVENTS_PER_ANON,
  HOME_CHANGES_PER_STUDENT,
  GROUP_CODE_MISSES_PER_IP,
  GROUP_JOINS_PER_IP,
  LOGIN_FAILS_PER_CODE,
  LOGIN_FAILS_PER_IP,
  LOGIN_FAILS_SITE,
  CODE_LOGIN_PAUSED,
  shutBy,
  shutMessage,
  SIGNUPS_PER_IP,
  TOO_MANY_SIGNUPS,
  TOO_MANY_TRIES,
  clientAddress,
  coachGlobal,
  limitKey,
  retryAfterSeconds,
  windowStart,
} from "@/lib/rateLimitCore";
export type { Limit } from "@/lib/rateLimitCore";

/** The address of the request being handled, for code that has no Request (server components, lib/session.ts). */
export async function currentAddress(): Promise<string> {
  try {
    return clientAddress(await headers());
  } catch {
    return "unknown";
  }
}

// --- no counters: warn once; in local dev, count in memory ---
let warned = false;
function warnOnce() {
  if (warned) return;
  warned = true;
  console.warn(
    process.env.NODE_ENV === "production"
      ? "[rate-limit] counters unavailable (is migration-29 applied?): limits are OFF until it is"
      : "[rate-limit] no Supabase counters (dev store): limits count in this process only",
  );
}
const memory = new Map<string, number>();
function memoryKey(key: string, start: Date) {
  return `${key}@${start.getTime()}`;
}
function fromMemory(key: string, start: Date, add: boolean): number {
  if (process.env.NODE_ENV === "production") return 0;
  const k = memoryKey(key, start);
  const n = (memory.get(k) ?? 0) + (add ? 1 : 0);
  if (add) memory.set(k, n);
  return n;
}

/** How many hits this subject has in the current window. */
export async function countOf(limit: Limit, subject: string, now: number = Date.now()): Promise<number> {
  const key = limitKey(limit, subject);
  const start = windowStart(limit, now);
  try {
    const n = await rateLimitCount(key, start);
    if (n !== null) return n;
  } catch (e) {
    console.error("[rate-limit] count failed", e);
  }
  warnOnce();
  return fromMemory(key, start, false);
}

/** True when the subject has used up the limit in this window. */
export async function isLimited(limit: Limit, subject: string, now: number = Date.now()): Promise<boolean> {
  return (await countOf(limit, subject, now)) >= limit.max;
}

/** Count one hit; returns the count after it. */
export async function hit(limit: Limit, subject: string, now: number = Date.now()): Promise<number> {
  const key = limitKey(limit, subject);
  const start = windowStart(limit, now);
  try {
    const n = await rateLimitHit(key, start);
    if (n !== null) return n;
  } catch (e) {
    console.error("[rate-limit] hit failed", e);
  }
  warnOnce();
  return fromMemory(key, start, true);
}


/**
 * Code login (rebuild Phase 2): the limit that shuts it for this address
 * right now, or null. The address's own limit as before; with
 * NEXT_PUBLIC_TABS_V2 the site-wide one too (lib/rateLimitCore.ts).
 */
export async function codeLoginShut(address: string): Promise<Limit | null> {
  const [mine, all] = await Promise.all([countOf(LOGIN_FAILS_PER_IP, address), TABS_V2 ? countOf(LOGIN_FAILS_SITE, SITE) : 0]);
  return shutBy(mine, all, TABS_V2);
}

/** A wrong code: counted for the address and, with the flag, for the site. The code itself is never part of a key or a log. */
export async function countWrongCode(address: string): Promise<void> {
  await Promise.all([hit(LOGIN_FAILS_PER_IP, address), TABS_V2 ? hit(LOGIN_FAILS_SITE, SITE) : null]);
}
