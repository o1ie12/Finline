/**
 * 06 E18, the checks that need no browser, widened by the rebuild's Phase 1
 * (docs/rebuild.md 4.7, docs/brand.md). The rules themselves are pure and
 * live in scripts/lib/designRules.mjs.
 *
 * Everywhere in app/ and components/:
 *   - no raw hex in a stylesheet outside app/tokens.css (one token file);
 *   - no text under 12px;
 *   - no radius typed in px (read a token; a drawing marks its line with an art comment);
 *   - no --life-* or --tt-* token defined outside app/tokens.css.
 * In the rebuilt folders (SCOPE below; each rebuilt screen adds its folder):
 *   - no raw hex in component code outside the art;
 *   - the copy rules: no emoji, no 我們, none of the retired labels.
 *
 *   node scripts/check-design-static.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { hasEmoji, hasRawHex, rawRadius, retiredWords, smallText, stripComments, strayToken } from "./lib/designRules.mjs";

const SCOPE = [
  "components/ui",
  "components/doc",
  "components/shell",
  "components/flow",
  "components/status",
  "components/map",
  "components/creator",
  "components/course",
  "components/game/TurnFlow.tsx",
  "components/game/MoneyStrip.tsx",
  "components/game/turn.module.css",
  "components/game/turnMood.ts",
  "components/transition/train.module.css",
  "app/(app)",
  "lib/design",
  // 人生 (2026-12): the game UI kit and every life screen.
  "components/life",
  "app/life-kit",
  // 組隊 (Phase 3).
  "components/groups",
  // The rebuild, Phase 1 (2026-12-13): the public site and the games.
  "components/landing",
  "components/games",
  // Phase 2: the sign-up ask, the 遊戲 tab and its list.
  "components/onboarding",
  "app/(app)/(tabs)/games",
  "content/games.ts",
  "components/sims",
  "components/play",
  "components/site",
  "components/SiteHeader.tsx",
  "components/SiteFooter.tsx",
  "app/(site)",
];
const EVERYWHERE = ["app", "components"];
const TOKENS = "app/tokens.css";
// Art may use raw hex (E2.1): the character, the scenes, the train.
const ART = ["components/art", "components/transition/Train.tsx", "components/life/LifeRoom.tsx"];
// lib/design/themeColor.ts is the browser chrome color: a meta tag cannot read a token.
const HEX_OK = ["lib/design/themeColor.ts"];
// The privacy policy and the terms speak as 我們 until the lawyer's review
// (docs/rebuild.md section 13); every other rule still applies to them.
// /about is the founders speaking for themselves (owner, 2026-12-13).
const WE_OK = ["app/(site)/privacy/", "app/(site)/terms/", "app/(site)/about/"];
const ROOT = new URL("..", import.meta.url).pathname;
// An art file inside a checked folder (the 人生 room) keeps its colors; the other rules still apply to it.
const isArt = (rel) => ART.some((a) => rel === a || rel.startsWith(a + "/"));

function files(dir) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [abs];
  const out = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|css)$/.test(f)) out.push(p);
    }
  };
  walk(abs);
  return out;
}

const problems = new Set();
const each = (dirs, fn) => {
  for (const dir of dirs) {
    for (const f of files(dir)) {
      const rel = f.replace(ROOT, "");
      readFileSync(f, "utf8")
        .split("\n")
        .forEach((line, i) => fn(rel, line, stripComments(line), `${rel}:${i + 1}`));
    }
  }
};

each(EVERYWHERE, (rel, line, code, at) => {
  if (rel === TOKENS) return;
  if (rel.endsWith(".css") && hasRawHex(code)) problems.add(`${at} raw hex in a stylesheet (app/tokens.css is the one token file)`);
  for (const size of smallText(code)) problems.add(`${at} text at ${size} (the floor is 12px)`);
  if (!isArt(rel) && rawRadius(line)) problems.add(`${at} radius in px (use a --r-* token)`);
  const stray = strayToken(code);
  if (stray) problems.add(`${at} ${stray}`);
});

each(SCOPE, (rel, line, code, at) => {
  // Raw hex: .ts and .tsx (E18 Tokens). lineVars computes against --ink's
  // value and is a documented exception.
  if (/\.tsx?$/.test(rel) && !isArt(rel) && !HEX_OK.includes(rel) && hasRawHex(code) && !rel.endsWith("lineVars.ts")) problems.add(`${at} raw hex`);
  if (hasEmoji(code)) problems.add(`${at} emoji`);
  const exempt = WE_OK.some((p) => rel.startsWith(p)) ? ["我們"] : [];
  for (const w of retiredWords(code, exempt)) problems.add(`${at} retired word 「${w}」`);
});
each(ART, (rel, line, code, at) => {
  if (hasEmoji(line)) problems.add(`${at} emoji`);
});

// Art budgets (E9.1.6, E17): each scene ≤ 20KB source, ≤ 60 elements, one
// <text> at most, no filters, masks or animation inside the SVG.
for (const f of files("components/art/scenes").filter((f) => !f.endsWith("index.tsx"))) {
  const rel = f.replace(ROOT, "");
  const src = readFileSync(f, "utf8");
  const size = statSync(f).size;
  if (size > 20_000) problems.add(`${rel} is ${size} bytes (scene budget 20KB)`);
  const elements = (src.match(/<(rect|path|circle|ellipse|text|g|polygon|line|polyline)\b/g) ?? []).length;
  if (elements > 60) problems.add(`${rel} has ${elements} elements (scene budget 60)`);
  if ((src.match(/<text\b/g) ?? []).length > 1) problems.add(`${rel} has more than one <text>`);
  if (/<(filter|mask|animate)/.test(src)) problems.add(`${rel} uses a filter, mask or SVG animation`);
}

for (const p of problems) console.log("FAIL", p);
console.log(`check-design-static: ${problems.size} problems (${SCOPE.length} folders for copy and hex; all of app/ and components/ for tokens, text size and radius)`);
process.exit(problems.size ? 1 : 0);
