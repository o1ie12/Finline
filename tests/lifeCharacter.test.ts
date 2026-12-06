/**
 * 人生: the four full-body people (public/life/people.riv), the old-avatar mapping,
 * RULE 6, the self-hosted wasm and the asset licenses.
 *
 * Run: npx tsx --test tests/lifeCharacter.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { AvatarSchema, CHARACTERS, DEFAULT_AVATAR, readAvatar } from "@/lib/avatar";
import { CHARACTER_ARTBOARD, CHARACTER_HAIR, RIG, characterOf, rigMotionFor } from "@/lib/lifeCharacter";
import { CREDITS } from "@/lib/credits";

const ROOT = join(__dirname, "..");
const rig = () => readFileSync(join(ROOT, "public", RIG.src));

/** A Rive name property: key 4, the length, the UTF-8 bytes. */
const nameBytes = (n: string) => Buffer.concat([Buffer.from([4, Buffer.byteLength(n)]), Buffer.from(n)]);

test("the shipped file holds the four people and nothing else from the artist's file", () => {
  const bytes = rig();
  assert.equal(bytes.subarray(0, 4).toString(), "RIVE");
  for (const c of CHARACTERS) assert.ok(bytes.includes(nameBytes(CHARACTER_ARTBOARD[c.id])), `${c.id}'s artboard is missing`);
  // The selection screen, the other artboards (one is another app's mascot) and the font are gone.
  for (const gone of ["Duo", "bummy", "Artboard", "wave 2"]) assert.ok(!bytes.includes(nameBytes(gone)), `${gone} is still in the file`);
  assert.ok(!bytes.includes(Buffer.from("Volkhov")), "the selection screen's font is still in the file");
});

test("two boys and two girls, each with a matching hair style", () => {
  assert.deepEqual(
    CHARACTERS.map((c) => c.group),
    ["boy", "boy", "girl", "girl"],
  );
  for (const c of CHARACTERS) assert.ok(CHARACTER_HAIR[c.id]);
});

test("a save from before the choice reads by its hair; the choice round-trips", () => {
  const old: Record<string, unknown> = { ...DEFAULT_AVATAR };
  delete old.character;
  const parsed = readAvatar(JSON.stringify(old));
  assert.ok(parsed);
  assert.equal(parsed.character, undefined);
  assert.equal(characterOf(parsed), "juan");
  assert.equal(characterOf({ hair: "curly" }), "ana");
  assert.equal(characterOf({ hair: "short", character: "alicia" }), "alicia");
  const saved = readAvatar(JSON.stringify({ ...DEFAULT_AVATAR, character: "ian" }));
  assert.equal(saved?.character, "ian");
  assert.equal(AvatarSchema.safeParse({ ...DEFAULT_AVATAR, character: "duo" }).success, false);
  // The accessory field from the earlier rig still reads, as none.
  const noAccessory: Record<string, unknown> = { ...DEFAULT_AVATAR };
  delete noAccessory.accessory;
  assert.equal(AvatarSchema.parse(noAccessory).accessory, "none");
});

test("mood picks the motion, never a color (RULE 6)", () => {
  assert.deepEqual(rigMotionFor("calm"), { kind: "stateMachine" });
  assert.deepEqual(rigMotionFor("tense"), { kind: "animation", name: "idle" });
  assert.deepEqual(rigMotionFor("stressed", "ana"), { kind: "animation", name: "attention" });
  assert.deepEqual(rigMotionFor("stressed", "juan"), { kind: "animation", name: "idle" });
  const src = readFileSync(join(ROOT, "lib/lifeCharacter.ts"), "utf8") + readFileSync(join(ROOT, "components/life/LifeCharacter.tsx"), "utf8");
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /money|cash|netWorth|spend|purchase|price|wealth|salary|income|progress|unlock|points/i);
  const props = /interface LifeCharacterProps \{([\s\S]*?)\n\}/.exec(src)?.[1] ?? "";
  const keys = [...props.matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);
  assert.deepEqual(keys.sort(), ["avatar", "className", "mood", "size", "title"]);
});

test("A4.5: every cached file's name carries its own content hash, and only hashed names are immutable", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "node_modules/@rive-app/canvas/package.json"), "utf8"));
  assert.equal(RIG.runtime, pkg.version, "RIG.runtime must match @rive-app/canvas");
  for (const url of [RIG.src, RIG.wasm, RIG.wasmFallback]) {
    const m = /\.([0-9a-f]{12})\.(riv|wasm)$/.exec(url);
    assert.ok(m, `${url} has no content hash in its name`);
    const hash = createHash("sha256").update(readFileSync(join(ROOT, "public", url))).digest("hex").slice(0, 12);
    assert.equal(m![1], hash, `${url} is named for other bytes: rename it to its hash`);
  }
  // Nothing else under public/life: an old name left behind would still be served.
  const files = readdirSync(join(ROOT, "public/life")).sort();
  assert.deepEqual(files, [RIG.src, RIG.wasm, RIG.wasmFallback].map((u) => u.replace("/life/", "")).sort());
  const config = readFileSync(join(ROOT, "next.config.ts"), "utf8");
  assert.match(config, /people\\\\\.\[0-9a-f\]\+/, "immutable only on hashed names");
  assert.doesNotMatch(config, /people\\\\\.riv\)/, "the fixed name is not immutable any more");
});

test("the self-hosted wasm matches the installed runtime", () => {
  for (const [url, f] of [[RIG.wasm, "rive.wasm"], [RIG.wasmFallback, "rive_fallback.wasm"]]) {
    const shipped = readFileSync(join(ROOT, "public", url));
    const installed = readFileSync(join(ROOT, "node_modules/@rive-app/canvas", f));
    assert.ok(shipped.equals(installed), `public${url} differs from node_modules; copy it again under its new hash name`);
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

test("the credits name the body 'Interactive character' and our own words never name another company's app", () => {
  const body = CREDITS.find((c) => c.author.startsWith("baitangzi20041012"));
  assert.ok(body);
  assert.equal(body.name, "Interactive character");
  assert.equal(body.license, "CC BY 4.0");
  assert.equal(body.licenseUrl, "https://creativecommons.org/licenses/by/4.0/");
  assert.ok(body.changes && body.sourceLabel);
  // The artist's page address is theirs and is linked as is; everything we wrote is checked.
  for (const c of CREDITS) {
    const ours = [c.name, c.what, c.author, c.license, c.sourceLabel ?? "", c.changes ?? ""].join(" ");
    assert.doesNotMatch(ours, /duolingo/i, c.name);
  }
  const doc = readFileSync(join(ROOT, "docs/assets.md"), "utf8").replace(/https?:\/\/\S+/g, "");
  assert.doesNotMatch(doc, /duolingo/i);
});
