/**
 * The no-account scam game at /try/scam (user-flow spec B1), pure.
 *
 * The result is kept in sessionStorage under GUEST_GAME_KEY so a refresh
 * shows the result card again. Nothing from it ever reaches an account.
 */
import { FRAUD_CARDS, type FraudOutcome } from "@/lib/sims/fraud";

export const GUEST_GAME_KEY = "fs_guest_game";

export interface GuestGame {
  game: "scam";
  /** scam cards answered 詐 */
  caught: number;
  /** scam cards the player answered; every scam card when none was answered */
  total: number;
  /** ISO time the game ended */
  at: string;
  /** up to two missed cards, believed scams first */
  missed: string[];
}

const SCAM_COUNT = FRAUD_CARDS.filter((c) => c.isScam).length;
const CARD_IDS = new Set(FRAUD_CARDS.map((c) => c.id));

export function guestGame(outcome: FraudOutcome, answers: Record<string, boolean>, at: Date): GuestGame {
  const scamsAnswered = FRAUD_CARDS.filter((c) => c.isScam && answers[c.id] !== undefined);
  const caught = scamsAnswered.filter((c) => answers[c.id] === true).length;
  const believed = outcome.wrong.filter((w) => w.card.isScam).map((w) => w.card.id);
  const falseAlarms = outcome.wrong.filter((w) => !w.card.isScam).map((w) => w.card.id);
  return {
    game: "scam",
    caught,
    total: scamsAnswered.length || SCAM_COUNT,
    at: at.toISOString(),
    missed: [...believed, ...falseAlarms].slice(0, 2),
  };
}

/** What was stored, checked; anything else is null. */
export function readGuestGame(raw: string | null): GuestGame | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<GuestGame>;
    const n = (x: unknown) => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= SCAM_COUNT;
    if (v.game !== "scam" || !n(v.caught) || !n(v.total) || (v.caught as number) > (v.total as number)) return null;
    if (typeof v.at !== "string" || Number.isNaN(Date.parse(v.at))) return null;
    const missed = Array.isArray(v.missed) ? v.missed.filter((id): id is string => typeof id === "string" && CARD_IDS.has(id)).slice(0, 2) : [];
    return { game: "scam", caught: v.caught as number, total: v.total as number, at: v.at, missed };
  } catch {
    return null;
  }
}
