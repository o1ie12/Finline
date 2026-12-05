/**
 * 人生: the character's art comes from an artist, not from code.
 *
 * The file is public/life/people.riv, made from "Choose your character!" by
 * Rive user anaruedalastra, CC BY, from the Rive community (credited on
 * /credits, listed in docs/assets.md). Our changes, made once to the file:
 *
 * - kept only the artist's four people (Ana, Juan, Alicia, Ian); the
 *   selection screen, the font and every other artboard are gone;
 * - each face's bottom corners are rounder (radius 18 → 62), a softer jaw;
 * - the backgrounds and tops are repainted in Finline's colors.
 *
 * A student picks one of the four (lib/avatar.ts CHARACTERS). Nothing is
 * recolored at runtime: the file is played as shipped.
 *
 * RULE 6 (lib/avatar.ts) holds here too: the look depends on the chosen
 * person only. Mood (from stress, which measures security, not wealth) only
 * decides whether the portrait moves.
 */

import { type Avatar, type CharacterId, type Mood } from "@/lib/avatar";

/** A URL that changes whenever the file does, so it can be cached for a year. */
export const versioned = (path: string, v: string | number) => `${path}?v=${v}`;

export const RIG = {
  src: "/life/people.riv",
  wasm: "/life/rive.wasm",
  wasmFallback: "/life/rive_fallback.wasm",
  /** @rive-app/canvas's version: the wasm URLs carry it so they can be cached for a year (next.config.ts). */
  runtime: "2.57.1",
  /** Every artboard has one; it plays the artist's idle loop. */
  stateMachine: "State Machine 1",
  bytes: 24900,
} as const;

/** Each person's artboard in the file. */
export const CHARACTER_ARTBOARD: Record<CharacterId, string> = {
  ana: "Ana",
  juan: "Juan",
  alicia: "Alicia",
  ian: "Ian",
};

const SHORT_HAIRS = new Set<Avatar["hair"]>(["short", "sidePart", "buzz"]);

/** The person a saved avatar shows. Saves from before the choice read by their hair. */
export function characterOf(a: Pick<Avatar, "character" | "hair">): CharacterId {
  return a.character ?? (SHORT_HAIRS.has(a.hair) ? "juan" : "ana");
}

/** A hair style that matches each person, so the older drawn avatar stays close. */
export const CHARACTER_HAIR: Record<CharacterId, Avatar["hair"]> = {
  juan: "short",
  ian: "buzz",
  ana: "curly",
  alicia: "longStraight",
};

/** Calm plays the idle loop; tense and stressed hold still. */
export type RigMotion = { kind: "stateMachine" } | { kind: "still" };

export function rigMotionFor(mood: Mood): RigMotion {
  return mood === "calm" ? { kind: "stateMachine" } : { kind: "still" };
}
