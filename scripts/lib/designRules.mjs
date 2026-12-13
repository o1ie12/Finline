/**
 * The pure rules behind scripts/check-design-static.mjs (rebuild Phase 1,
 * docs/brand.md). Each takes one line of source and says what is wrong with
 * it, so tests/designRules.test.ts can hold them without touching the disk.
 */

/** The floor for any label (docs/brand.md, type and touch). */
export const MIN_TEXT_PX = 12;

const HEX = /#[0-9A-Fa-f]{3,8}\b/;
// Emoji and pictographs (not CJK, not punctuation). ▲ ▼ − + are not in these ranges.
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
export const RETIRED = ["我的工具", "提交", "下一張", "下一題", "我們"];

/** A line without its comments: a rule never fires on a comment. */
export function stripComments(line) {
  return line.replace(/\/\/.*$|\/\*.*?\*\/|^\s*\*.*$/g, "");
}

export function hasRawHex(code) {
  return HEX.test(code);
}

export function hasEmoji(code) {
  return EMOJI.test(code);
}

export function retiredWords(code, exempt = []) {
  return RETIRED.filter((w) => !exempt.includes(w) && code.includes(w));
}

const UNIT_PX = { px: 1, rem: 16, pt: 4 / 3 };

/** Every text size on the line that is under the floor, as written ("11px", "0.6875rem"). */
export function smallText(code) {
  const out = [];
  // CSS: font-size, and the size in a font shorthand (font: 500 0.6875rem/1 ...).
  for (const m of code.matchAll(/font-size:\s*([\d.]+)(px|rem|pt)\b/g)) {
    if (Number(m[1]) * UNIT_PX[m[2]] < MIN_TEXT_PX - 0.01) out.push(m[1] + m[2]);
  }
  for (const m of code.matchAll(/\bfont:\s*[^;]*?\b([\d.]+)(px|rem|pt)\s*(?:\/|\s)/g)) {
    if (Number(m[1]) * UNIT_PX[m[2]] < MIN_TEXT_PX - 0.01) out.push(m[1] + m[2]);
  }
  // Tailwind: text-[11px], text-[0.6rem].
  for (const m of code.matchAll(/\btext-\[([\d.]+)(px|rem)\]/g)) {
    if (Number(m[1]) * UNIT_PX[m[2]] < MIN_TEXT_PX - 0.01) out.push(m[1] + m[2]);
  }
  // Inline style: fontSize: 11 or fontSize: "11px".
  for (const m of code.matchAll(/\bfontSize:\s*["']?([\d.]+)(px)?["']?\s*[,}]/g)) {
    if (Number(m[1]) < MIN_TEXT_PX) out.push(m[1] + "px");
  }
  return out;
}

/**
 * A radius typed in px instead of read from a token. `line` is the raw line:
 * a drawing (the phone on the home, the train) marks its own shape with an
 * art comment and keeps it.
 */
export function rawRadius(line) {
  if (line.includes("/* art */")) return false;
  const code = stripComments(line);
  if (/border(?:-(?:top|bottom|start|end))?(?:-(?:left|right|start|end))?-radius:[^;]*?(?<![\w-])\d*\.?\d+px/.test(code)) return true;
  if (/\brounded(?:-[trblse]{1,2})?-\[\d*\.?\d+px\]/.test(code)) return true;
  if (/\bborderRadius:\s*(?:\d|["'`]\d)/.test(code)) return true;
  return false;
}

/** A --life-* or --tt-* token defined outside app/tokens.css, or the two money carriers that were removed. */
export function strayToken(code) {
  if (/^\s*--(?:life|tt)-[a-z0-9-]+\s*:/.test(code)) return "token defined outside app/tokens.css";
  if (/--life-(?:up|down)\b/.test(code)) return "--life-up / --life-down were removed (use --delta-* for money, --good / --bad for answers)";
  return null;
}
