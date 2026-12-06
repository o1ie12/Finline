/**
 * 人生: the character's art comes from artists, not from code.
 *
 * public/life/people.riv puts together two Rive community files, both CC BY
 * (credited on /credits, listed in docs/assets.md):
 *
 * - the body, its bones and its animations (idle, wave, a stressed pose) from
 *   "Interactive character" by baitangzi20041012, with its own head
 *   hidden;
 * - on the body's head bone, the head of one of four people from "Choose your
 *   character!" by anaruedalastra (Ana, Juan, Alicia, Ian), faces rounder at
 *   the jaw and repainted in Finline's colors.
 *
 * One artboard per person; the hands take the face's skin and the top the
 * person's shirt color. The guys have their own build (broader chest,
 * straight trousers, their own shoes), stand square (feet apart, torso
 * upright), and have open eyes and a level smile (the artist's eyelids
 * hidden, the tilted mouth levelled); the girls keep the artist's body,
 * poses and faces. All of this was done once, to the file,
 * before it was committed. Nothing is recolored on the phone.
 *
 * RULE 6 (lib/avatar.ts) holds here too: the look depends on the chosen
 * person only. Mood (from stress, which measures security, not wealth) picks
 * the animation, never a color or a part.
 */

import { CHARACTERS, type Avatar, type CharacterId, type Mood } from "@/lib/avatar";

/**
 * A4.5 (2026-12-06): each file's name carries the first 12 hex digits of its
 * SHA-256, so a changed file gets a new name and only these hashed names are
 * cached for a year (next.config.ts). tests/lifeCharacter.test.ts checks every
 * name against its bytes. To ship a new file: copy it in under its new hash
 * name, delete the old one, and change the name here.
 */
export const RIG = {
  src: "/life/people.f511277da21b.riv",
  wasm: "/life/rive.7acfa4bed058.wasm",
  wasmFallback: "/life/rive_fallback.180675221662.wasm",
  /** @rive-app/canvas's version; the wasm files must be that version's (the test compares them). */
  runtime: "2.57.1",
  /** Idle, and a wave when the character is tapped. */
  stateMachine: "State Machine 1",
  /** The state machine's one input: a trigger that plays the wave. */
  tapInput: "Click",
  /** Artboard size in the file; the canvas keeps this ratio. */
  width: 300,
  height: 400,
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

/** The animation for a mood. Calm runs the state machine; tense idles; stressed holds the stressed pose (the guys idle). */
export type RigMotion = { kind: "stateMachine" } | { kind: "animation"; name: "attention" | "idle" };

export function rigMotionFor(mood: Mood, who: CharacterId = "ana"): RigMotion {
  switch (mood) {
    case "calm":
      return { kind: "stateMachine" };
    case "tense":
      return { kind: "animation", name: "idle" };
    case "stressed":
      return { kind: "animation", name: CHARACTERS.find((c) => c.id === who)?.group === "boy" ? "idle" : "attention" };
  }
}
