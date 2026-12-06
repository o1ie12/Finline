/**
 * 人生 for a guest (first ten minutes, Phase 1): the first two months of the
 * prologue, played before signing up.
 *
 * The browser keeps the guest's choices, never their state: a list of story
 * actions in one cookie (GUEST_COOKIE), with the character. The server
 * rebuilds the life from that list on every request, through the same
 * engine, and replays it once more into the new account at sign-up. A list
 * the engine refuses anywhere is refused whole, so an edited cookie can't
 * buy a save. Nothing is stored for a guest, so a guest earns no 徽章 and no
 * ledger events.
 *
 * Months 0 and 1 make no seeded draws (the only prologue draw is a friend
 * repaying a loan, and the first loan card is month 6), so a replay gives the
 * same life whatever the seed; tests/lifeGuest.test.ts holds that.
 */

import { z } from "zod";
import { AvatarSchema, type Avatar } from "@/lib/avatar";
import { storyCtxFor } from "./lifeCore";
import { applyStoryAction, newStory, StoryActionSchema, type Story, type StoryAction } from "./story";

export const GUEST_COOKIE = "fs_guest_life";
/** Kept on the device for 30 days, as a plain cookie (never trusted: replayed). */
export const GUEST_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;
/** A guest plays engine months 0 and 1 (the student's first two months). */
export const GUEST_LAST_MONTH = 1;
/** Two months are at most 8 actions; the rest is room for 如果當初 and a retry. */
export const GUEST_MAX_ACTIONS = 16;

/** The guest's story actions: the prologue's month steps only. */
const GuestActionSchema = StoryActionSchema.refine((a) => ["onboard", "payday", "card", "endMonth", "whatIf", "seenRecap", "tourOffer"].includes(a.type), "not a guest action");

export const GuestLifeSchema = z.object({
  v: z.literal(1),
  avatar: AvatarSchema,
  actions: z.array(GuestActionSchema).min(1).max(GUEST_MAX_ACTIONS),
});
export type GuestLife = { v: 1; avatar: Avatar; actions: StoryAction[] };

export function encodeGuest(g: GuestLife): string {
  return Buffer.from(JSON.stringify(g), "utf8").toString("base64url");
}

/** The cookie's guest life, or null when it is missing or not a well-formed list. */
export function decodeGuest(raw: string | null | undefined): GuestLife | null {
  if (!raw || raw.length > 4000) return null;
  try {
    const parsed = GuestLifeSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return parsed.success ? (parsed.data as GuestLife) : null;
  } catch {
    return null;
  }
}

/** Whether the guest can still play: in the prologue, up to the end of month 1. */
export function guestCanAct(story: Story): boolean {
  return story.stage === "prologue" && !!story.prologue && story.prologue.month <= GUEST_LAST_MONTH;
}

export type ReplayResult = { ok: true; story: Story } | { ok: false; error: string; at: number };

/**
 * Play a list of actions from a new story: the first is `onboard`, and every
 * one must be accepted by the engine while the guest can still act. `start`
 * replays onto an account's own fresh story at sign-up.
 */
export function replayGuest(actions: readonly StoryAction[], opts: { seed: number; pensionRate?: number; start?: Story; nowIso?: string }): ReplayResult {
  if (actions.length === 0 || actions[0].type !== "onboard") return { ok: false, error: "no_onboard", at: 0 };
  if (actions.length > GUEST_MAX_ACTIONS) return { ok: false, error: "too_long", at: GUEST_MAX_ACTIONS };
  let story = structuredClone(opts.start ?? newStory());
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    if (i > 0 && action.type === "onboard") return { ok: false, error: "onboard_twice", at: i };
    // The tour offer's answer is not a turn: it may come after the last guest month.
    if (i > 0 && action.type !== "tourOffer" && !guestCanAct(story)) return { ok: false, error: "guest_limit", at: i };
    const res = applyStoryAction(story, action, storyCtxFor(opts.seed, opts.pensionRate ?? 0, story, { holdChapters: false, nowIso: opts.nowIso }));
    if (!res.ok) return { ok: false, error: res.error, at: i };
    story = res.story;
  }
  return { ok: true, story };
}
