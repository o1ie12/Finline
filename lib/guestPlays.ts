/**
 * A guest's finished games on this device (rebuild Phase 2, onboarding step
 * 4): the first ask to sign up comes after the second finished game, or at
 * the end of the guest's months in the life (components/life/LifeHome.tsx),
 * whichever is first. It is asked once: after 先不要 the count goes on but
 * the ask does not come back by itself (the header still has 免費註冊).
 *
 * Pure, with the storage passed in. Kept in localStorage under
 * GUEST_PLAYS_KEY: a count and whether the ask was answered. No name, no
 * score, nothing sent anywhere.
 */
export const GUEST_PLAYS_KEY = "fs_guest_plays";
/** The ask comes after this many finished games. */
export const ASK_AFTER_GAMES = 2;
const MAX_COUNT = 999;

export interface GuestPlays {
  /** games finished as a guest */
  finished: number;
  /** the sign-up ask was shown and answered 先不要 */
  declined: boolean;
}

export const NO_PLAYS: GuestPlays = { finished: 0, declined: false };

/** What was stored, checked; anything else is a fresh count. */
export function readGuestPlays(raw: string | null | undefined): GuestPlays {
  if (!raw) return NO_PLAYS;
  try {
    const v = JSON.parse(raw) as Partial<GuestPlays>;
    const n = v.finished;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return NO_PLAYS;
    return { finished: Math.min(n, MAX_COUNT), declined: v.declined === true };
  } catch {
    return NO_PLAYS;
  }
}

export function afterGame(p: GuestPlays): GuestPlays {
  return { ...p, finished: Math.min(p.finished + 1, MAX_COUNT) };
}

export function afterDecline(p: GuestPlays): GuestPlays {
  return { ...p, declined: true };
}

/** Whether the sign-up ask shows now: a guest, two games finished, not declined. */
export function askNow(p: GuestPlays, signedIn: boolean): boolean {
  return !signedIn && !p.declined && p.finished >= ASK_AFTER_GAMES;
}

type Store = Pick<Storage, "getItem" | "setItem">;

function storage(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The device's count; a fresh one where storage cannot be read. */
export function loadGuestPlays(store: Store | null = storage()): GuestPlays {
  try {
    return readGuestPlays(store?.getItem(GUEST_PLAYS_KEY));
  } catch {
    return NO_PLAYS;
  }
}

/** Save the count; quietly does nothing in a private tab. Returns what was given. */
export function saveGuestPlays(p: GuestPlays, store: Store | null = storage()): GuestPlays {
  try {
    store?.setItem(GUEST_PLAYS_KEY, JSON.stringify(p));
  } catch {
    // private mode: the count lasts for this page only
  }
  return p;
}
