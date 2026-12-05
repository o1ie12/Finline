/**
 * 人生 Phase 1: the Rive character, its recoloring, the old-avatar mapping,
 * RULE 6, the self-hosted wasm and the asset licenses.
 *
 * Run: npx tsx --test tests/lifeCharacter.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ACCESSORIES,
  AvatarSchema,
  DEFAULT_AVATAR,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  readAvatar,
} from "@/lib/avatar";
import { RIG, RIG_SHORT_HAIR_HIDDEN, RIG_SLOTS, isShortHair, recolorRig, rigColorsFor, rigHiddenFor, rigMatches, rigMotionFor } from "@/lib/lifeCharacter";
import { CREDITS } from "@/lib/credits";

const ROOT = join(__dirname, "..");
const rig = () => new Uint8Array(readFileSync(join(ROOT, "public", RIG.src)));

function colorAt(bytes: Uint8Array, o: number): string {
  return [bytes[o + 2], bytes[o + 1], bytes[o]].map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase();
}

test("the shipped rig is the file the offsets were found in", () => {
  assert.equal(rigMatches(rig()), true);
});

test("recolor writes each slot's color at its offsets and nothing else", () => {
  const before = rig();
  const after = recolorRig(before, { skin: "#7E5236", hair: "#B07A3C", top: "#2F6FDB" });
  for (const o of RIG_SLOTS.skin.offsets) assert.equal(colorAt(after, o), "7E5236");
  for (const o of RIG_SLOTS.hair.offsets) assert.equal(colorAt(after, o), "B07A3C");
  for (const o of RIG_SLOTS.top.offsets) assert.equal(colorAt(after, o), "2F6FDB");
  // Trousers share the hair's color in the file and must not move with it.
  for (const o of RIG_SLOTS.trousers.offsets) assert.equal(colorAt(after, o), RIG_SLOTS.trousers.from);
  const touched = new Set<number>();
  for (const slot of ["skin", "hair", "top"] as const) for (const o of RIG_SLOTS[slot].offsets) [0, 1, 2].forEach((d) => touched.add(o + d));
  let changed = 0;
  for (let i = 0; i < before.length; i++) {
    if (before[i] !== after[i]) {
      changed++;
      assert.ok(touched.has(i), `byte ${i} changed outside a slot`);
    }
  }
  assert.ok(changed > 0);
  // The input is never mutated.
  assert.equal(rigMatches(before), true);
});

test("a file that is not the rig is returned unchanged", () => {
  const other = rig();
  other[RIG_SLOTS.skin.offsets[0]] ^= 0xff;
  const out = recolorRig(other, { skin: "#000000" });
  assert.deepEqual(out, other);
  assert.equal(rigMatches(new Uint8Array(10)), false);
});

test("every saved avatar maps to valid rig colors, old saves included", () => {
  for (const skin of SKIN_TONES)
    for (const hair of HAIR_COLORS)
      for (const top of OUTFIT_COLORS)
        for (const acc of ACCESSORIES) {
          const c = rigColorsFor({ skin: skin.id, hairColor: hair.id, outfitColor: top.id, accessory: acc.id });
          assert.equal(c.skin, skin.hex);
          assert.equal(c.hair, hair.hex);
          assert.equal(c.top, top.hex);
          if (acc.id === "earrings") assert.equal(c.earringA, undefined);
          else assert.equal(c.earringA, hair.hex);
          const bytes = recolorRig(rig(), c);
          assert.equal(bytes.length, RIG.bytes);
        }
  // A save from before the accessory field reads with none.
  const { accessory: _a, ...old } = DEFAULT_AVATAR;
  void _a;
  const parsed = readAvatar(old);
  assert.ok(parsed);
  assert.equal(parsed.accessory, "none");
  assert.ok(AvatarSchema.safeParse({ ...DEFAULT_AVATAR, accessory: "hat" }).success === false);
});

test("mood picks the motion, never a color (RULE 6)", () => {
  assert.deepEqual(rigMotionFor("calm"), { kind: "stateMachine" });
  assert.equal(rigMotionFor("tense").kind, "animation");
  assert.equal(rigMotionFor("stressed").kind, "animation");
  const src = readFileSync(join(ROOT, "lib/lifeCharacter.ts"), "utf8") + readFileSync(join(ROOT, "components/life/LifeCharacter.tsx"), "utf8");
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /money|cash|netWorth|spend|purchase|price|wealth|salary|income|progress|unlock|points/i);
  const props = /interface LifeCharacterProps \{([\s\S]*?)\n\}/.exec(src)?.[1] ?? "";
  const keys = [...props.matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);
  assert.deepEqual(keys.sort(), ["avatar", "className", "mood", "size", "title"]);
});

test("the cached URLs change with the files: runtime version and rig size", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "node_modules/@rive-app/canvas/package.json"), "utf8"));
  assert.equal(RIG.runtime, pkg.version, "RIG.runtime must match @rive-app/canvas (the wasm URL is cached for a year)");
  assert.equal(rig().length, RIG.bytes, "RIG.bytes must match public/life/character.riv (its URL is cached for a year)");
});

test("the self-hosted wasm matches the installed runtime", () => {
  for (const f of ["rive.wasm", "rive_fallback.wasm"]) {
    const shipped = readFileSync(join(ROOT, "public/life", f));
    const installed = readFileSync(join(ROOT, "node_modules/@rive-app/canvas", f));
    assert.ok(shipped.equals(installed), `public/life/${f} differs from node_modules; copy it again`);
  }
});

test("every credited asset has an allowed license and appears in docs/assets.md", () => {
  const doc = readFileSync(join(ROOT, "docs/assets.md"), "utf8");
  for (const c of CREDITS) {
    assert.match(c.license, /^(CC0|MIT|SIL Open Font License|CC BY)\b/, c.name);
    assert.doesNotMatch(c.license, /NC|ND/, c.name);
    assert.ok(doc.includes(c.source), `${c.name} missing from docs/assets.md`);
  }
});

test("boy and girl: short styles hide the curls and the bun, nothing else changes", () => {
  const bytes = rig();
  const longHair = recolorRig(bytes, {}, rigHiddenFor({ hair: "bun" }));
  assert.ok(Buffer.from(longHair).equals(Buffer.from(bytes)), "long hair leaves the file as drawn");
  const short = recolorRig(bytes, {}, rigHiddenFor({ hair: "short" }));
  const changed = [...short.keys()].filter((i) => short[i] !== bytes[i]);
  assert.deepEqual(changed, RIG_SHORT_HAIR_HIDDEN.map((o) => o + 3), "only the alpha byte of the five hidden shapes");
  for (const o of RIG_SHORT_HAIR_HIDDEN) assert.equal(short[o + 3], 0);
  assert.ok(isShortHair("sidePart") && isShortHair("buzz") && !isShortHair("ponytail"));
  // Only hair shapes can be hidden.
  const skinOffset = RIG_SLOTS.skin.offsets[0];
  assert.equal(recolorRig(bytes, {}, [skinOffset])[skinOffset + 3], 0xff);
});
