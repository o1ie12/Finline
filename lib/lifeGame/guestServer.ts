import "server-only";

/**
 * A guest's 人生 on the server (lib/lifeGame/guest.ts): read the cookie,
 * replay it, and show it. Nothing is stored for a guest.
 */

import { cookies } from "next/headers";
import type { Avatar } from "@/lib/avatar";
import type { GameContext } from "./engine";
import { newGame } from "./engine";
import { decodeGuest, encodeGuest, GUEST_COOKIE, GUEST_COOKIE_MAX_AGE, replayGuest, type GuestLife } from "./guest";
import { lifeView, type LifeView } from "./lifeView";
import type { Story, StoryAction } from "./story";
import type { LifeState } from "./types";

/** A guest's life has one fixed seed: months 0 and 1 make no draws, and the account's own seed takes over at sign-up. */
const GUEST_SEED = 1;

/** A guest has finished no lines and has no profile yet. */
const GUEST_CONTEXT: GameContext = { completed: new Set(), profile: {}, studentLoanMonthly: null, goal: null };

export interface GuestPlay {
  guest: GuestLife;
  avatar: Avatar;
  story: Story;
  state: LifeState;
  view: LifeView;
}

/** Build the guest's life from a list; the engine's reason when it refuses one. */
export function tryGuest(guest: GuestLife): GuestPlay | { error: string } {
  const base = newGame(GUEST_SEED, GUEST_CONTEXT);
  const replay = replayGuest(guest.actions, { seed: GUEST_SEED, pensionRate: base.pension.rate });
  if (!replay.ok) return { error: replay.error };
  const state: LifeState = { ...base, story: replay.story };
  return { guest, avatar: guest.avatar, story: replay.story, state, view: lifeView(state, GUEST_CONTEXT, replay.story, { guest: true }) };
}

/** Build the guest's life from a list (null when the engine refuses it). */
export function playGuest(guest: GuestLife): GuestPlay | null {
  const r = tryGuest(guest);
  return "error" in r ? null : r;
}

/** The cookie's list, as stored (not yet replayed). */
export async function readGuestCookie(): Promise<GuestLife | null> {
  const store = await cookies();
  return decodeGuest(store.get(GUEST_COOKIE)?.value);
}

/** The guest's life from this request's cookie, or null when there is none or it does not replay. */
export async function currentGuestLife(): Promise<GuestPlay | null> {
  const g = await readGuestCookie();
  return g ? playGuest(g) : null;
}

export function guestCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_COOKIE_MAX_AGE,
  };
}

export function guestCookieValue(avatar: Avatar, actions: StoryAction[]): string {
  return encodeGuest({ v: 1, avatar, actions });
}
