/**
 * 人生 Phase 1: the character's art comes from an artist, not from code.
 *
 * The rig is a Rive file (public/life/character.riv): "Interactive Duolingo
 * Character" by Rive user baitangzi20041012, CC BY, from the Rive community
 * (credited on /credits, listed in docs/assets.md). It is the artist's own
 * self-portrait drawn to Duolingo's public illustration guidelines; it is not
 * Duolingo's art.
 *
 * The file has one body, one face and one outfit shape, so the only parts a
 * student can change are colors. The artist's colors are SolidColor values in
 * the file (Rive property key 37, stored as B, G, R, A). `recolorRig` rewrites
 * those bytes before the file is handed to the runtime, after checking each
 * offset still holds the color it expects, so a different file can never be
 * patched blindly. The offsets were found by painting each color in turn and
 * rendering every animation (docs/archive/redesign/life-phase-1-report.md).
 *
 * RULE 6 (lib/avatar.ts) holds here too: the look depends on the chosen parts
 * only. Mood (from stress, which measures security, not wealth) picks the
 * animation, never a color or a part.
 */

import {
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  shade,
  type Avatar,
  type Mood,
} from "@/lib/avatar";

/** A URL that changes whenever the file does, so it can be cached for a year. */
export const versioned = (path: string, v: string | number) => `${path}?v=${v}`;

export const RIG = {
  src: "/life/character.riv",
  wasm: "/life/rive.wasm",
  wasmFallback: "/life/rive_fallback.wasm",
  /** @rive-app/canvas's version: the wasm URLs carry it so they can be cached for a year (next.config.ts). */
  runtime: "2.57.1",
  artboard: "Artboard",
  stateMachine: "State Machine 1",
  /** The rig's one input: a trigger that plays the wave. */
  tapInput: "Click",
  /** Artboard size in the file; the canvas keeps this ratio. */
  width: 300,
  height: 400,
  bytes: 26844,
} as const;

/** One recolorable part: the artist's color and every offset that holds it. */
interface Slot {
  from: string;
  offsets: readonly number[];
}

/**
 * The parts, by the artist's color. `#231525` is both the hair and the
 * trousers; only the offsets that render as each are listed. The same color at
 * 514 and in the later part of the file never shows in any animation and is
 * left alone.
 */
export const RIG_SLOTS = {
  skin: {
    from: "FAB8A8",
    offsets: [
      1274, 1332, 1390, 1448, 1506, 1674, 2668, 3296, 3355, 17516, 17617, 18535, 19423, 19471, 20163, 20221, 20279,
      20337, 20395, 20607, 21510, 22378, 22436, 23446, 23504, 24399, 24452, 24964, 25652, 25711,
    ],
  },
  /** Nose and cheeks: a deeper skin. */
  skinShade: { from: "E4806F", offsets: [3096, 19158, 22123, 23398, 25501] },
  hair: { from: "231525", offsets: [2727, 2786, 3414, 3473, 3532, 3591, 3650, 3709] },
  trousers: { from: "231525", offsets: [446, 775, 1078, 1156] },
  top: {
    from: "FDBC55",
    offsets: [
      350, 1564, 1732, 2090, 17405, 17463, 17569, 17665, 20443, 20501, 20559, 20655, 23206, 23322, 24510, 24568, 24626,
      24684,
    ],
  },
  shoes: { from: "FB4D23", offsets: [586, 889, 17723, 18003, 20713, 20998, 23105, 23153] },
  earringA: { from: "FF7A2F", offsets: [2143, 2405, 18288, 18588, 21273, 21553, 24727, 25007] },
  earringB: { from: "4D72F4", offsets: [2352, 2614, 18482, 18964, 21467, 21929, 24921, 25307] },
} as const satisfies Record<string, Slot>;

/**
 * The hair is eight shapes: the crown (3709), the fringe (2727, 2786), two
 * back curls (3414, 3473), two side curls (3532, 3591) and the bun (3650).
 * Short hair hides the curls and the bun (alpha 0); nothing is drawn.
 */
export const RIG_SHORT_HAIR_HIDDEN = [3414, 3473, 3532, 3591, 3650] as const;

/** Short styles draw short hair (the boy); the others keep the artist's long hair and bun. */
const SHORT_HAIRS = new Set<Avatar["hair"]>(["short", "sidePart", "buzz"]);
export const isShortHair = (hair: Avatar["hair"]) => SHORT_HAIRS.has(hair);

export type RigSlot = keyof typeof RIG_SLOTS;
export type RigColors = Partial<Record<RigSlot, string>>;

function parseHex(hex: string): [number, number, number] {
  const h = hex.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`not a color: ${hex}`);
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** True when every slot's offsets hold the artist's color (B, G, R, FF). */
export function rigMatches(bytes: Uint8Array): boolean {
  if (bytes.length !== RIG.bytes) return false;
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== "RIVE") return false;
  for (const slot of Object.values(RIG_SLOTS) as Slot[]) {
    const [r, g, b] = parseHex(slot.from);
    for (const o of slot.offsets) {
      if (bytes[o - 1] !== 0x25) return false;
      if (bytes[o] !== b || bytes[o + 1] !== g || bytes[o + 2] !== r || bytes[o + 3] !== 0xff) return false;
    }
  }
  return true;
}

/**
 * A recolored copy of the rig. Returns the bytes unchanged (copied) when the
 * file is not the one the offsets were found in.
 */
export function recolorRig(bytes: Uint8Array, colors: RigColors, hide: readonly number[] = []): Uint8Array {
  const out = new Uint8Array(bytes);
  if (!rigMatches(bytes)) return out;
  // Only hair shapes can be hidden; anything else is ignored.
  const hair: readonly number[] = RIG_SLOTS.hair.offsets;
  for (const o of hide) if (hair.includes(o)) out[o + 3] = 0;
  for (const [slot, hex] of Object.entries(colors) as [RigSlot, string | undefined][]) {
    if (!hex) continue;
    const [r, g, b] = parseHex(hex);
    for (const o of RIG_SLOTS[slot].offsets) {
      out[o] = b;
      out[o + 1] = g;
      out[o + 2] = r;
    }
  }
  return out;
}

function hexOf<T extends { id: string; hex: string }>(list: readonly T[], id: string): string {
  return (list.find((o) => o.id === id) ?? list[0]).hex;
}

/**
 * A saved avatar (students.avatar, migration 22) as rig colors. Skin tone,
 * hair color and outfit color carry over exactly. Hair style, face and outfit
 * style have no counterpart in this rig and are kept in the data, unchanged,
 * for a later rig. Earrings off paints them in the hair color, where they hang.
 */
export function rigColorsFor(a: Pick<Avatar, "skin" | "hairColor" | "outfitColor" | "accessory">): RigColors {
  const skin = hexOf(SKIN_TONES, a.skin);
  const hair = hexOf(HAIR_COLORS, a.hairColor);
  const colors: RigColors = {
    skin,
    skinShade: shade(skin, 0.16),
    hair,
    top: hexOf(OUTFIT_COLORS, a.outfitColor),
  };
  if (a.accessory !== "earrings") {
    colors.earringA = hair;
    colors.earringB = hair;
  }
  return colors;
}

/** The hair shapes a saved avatar hides: short styles hide the curls and the bun. */
export function rigHiddenFor(a: Pick<Avatar, "hair">): readonly number[] {
  return isShortHair(a.hair) ? RIG_SHORT_HAIR_HIDDEN : [];
}

/** The animation for a mood. The state machine runs while calm; tense and stressed hold a pose. */
export type RigMotion = { kind: "stateMachine" } | { kind: "animation"; name: "attention" | "idle" | "wave" };

export function rigMotionFor(mood: Mood): RigMotion {
  switch (mood) {
    case "calm":
      return { kind: "stateMachine" };
    case "tense":
      return { kind: "animation", name: "idle" };
    case "stressed":
      return { kind: "animation", name: "attention" };
  }
}
