/**
 * Rebuild Phase 1 (docs/rebuild.md section 4, docs/brand.md): the design
 * check's pure rules, the money direction helper, and the one token file.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { hasEmoji, hasRawHex, rawRadius, retiredWords, smallText, stripComments, strayToken } from "../scripts/lib/designRules.mjs";
import { arrowWhen, directionArrow, directionSign, moneyDirection } from "../lib/moneyDirection";

const ROOT = join(__dirname, "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${f}`;
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

test("smallText: under 12px fails in every way a size is written", () => {
  assert.deepEqual(smallText("  font-size: 11px;"), ["11px"]);
  assert.deepEqual(smallText("  font-size: 0.6875rem;"), ["0.6875rem"]);
  assert.deepEqual(smallText("    font-size: 8pt;"), ["8pt"]);
  assert.deepEqual(smallText("  font: 500 0.6875rem/1 var(--font-ui);"), ["0.6875rem"]);
  assert.deepEqual(smallText('<p className="money text-[9px] font-medium">'), ["9px"]);
  assert.deepEqual(smallText("style={{ fontSize: 10, color: x }}"), ["10px"]);
  assert.deepEqual(smallText('style={{ fontSize: "11px" }}'), ["11px"]);
});

test("smallText: 12px and up passes, and a relative size is not guessed at", () => {
  for (const ok of [
    "font-size: 12px;",
    "font-size: 0.75rem;",
    "font-size: 9pt;",
    "font-size: 0.5em;",
    "font-size: var(--text-caption);",
    "font: 500 0.8125rem/1.125rem var(--font-ui);",
    'className="text-xs text-[15px] text-[13.5px]"',
    "style={{ fontSize: 12 }}",
    "font-size: clamp(56px, 12vw, 120px);",
  ]) {
    assert.deepEqual(smallText(ok), [], ok);
  }
});

test("rawRadius: px fails, tokens and shapes pass, a drawing keeps its line", () => {
  for (const bad of [
    "  border-radius: 12px;",
    "  border-radius: 22px 22px 0 0;",
    "  border-bottom-left-radius: 4px;",
    "  border-radius: calc(var(--r-sm) - 3px);",
    '<div className="rounded-[20px] bg-ink">',
    "borderRadius: 8,",
    'borderRadius: "999px",',
  ]) {
    assert.equal(rawRadius(bad), true, bad);
  }
  for (const ok of [
    "  border-radius: var(--r-md);",
    "  border-radius: var(--r-xl) var(--r-xl) 0 0;",
    "  border-radius: 50%;",
    "  border-radius: 0;",
    "  border-radius: inherit;",
    "  border-radius: calc(var(--u) * 14);",
    "  border-radius: 52px; /* art */",
    '<div className="rounded-2xl rounded-[50%] rounded-[var(--r-20)]">',
    'borderRadius: "var(--r-pill)",',
    "  /* border-radius: 12px; */",
  ]) {
    assert.equal(rawRadius(ok), false, ok);
  }
});

test("hex, emoji, retired words and comments", () => {
  assert.equal(hasRawHex("color: #fff;"), true);
  assert.equal(hasRawHex("color: var(--ink);"), false);
  assert.equal(hasRawHex(stripComments("color: var(--ink); /* was #16202a */")), false);
  assert.equal(hasEmoji("⚠️ 這是示意數字"), true);
  // The arrows and signs money uses are not emoji.
  assert.equal(hasEmoji("▲ +1,200 ▼ −300 × ›"), false);
  assert.deepEqual(retiredWords("歡迎寫信給我們"), ["我們"]);
  assert.deepEqual(retiredWords("歡迎寫信給我們", ["我們"]), []);
  assert.deepEqual(retiredWords("歡迎寫信來"), []);
});

test("strayToken: life and transition tokens belong to app/tokens.css; the money carriers are gone", () => {
  assert.ok(strayToken("  --life-go: var(--info);"));
  assert.ok(strayToken("  --tt-wall: var(--station-wall);"));
  assert.ok(strayToken("  color: var(--life-up);"));
  assert.ok(strayToken("  background: var(--life-down-soft);"));
  assert.equal(strayToken("  color: var(--life-go);"), null);
  assert.equal(strayToken("  --edge: var(--good);"), null);
});

test("money direction: sign and arrow, never a colour", () => {
  assert.equal(moneyDirection(1200), "up");
  assert.equal(moneyDirection(-0.5), "down");
  assert.equal(moneyDirection(0), "flat");
  assert.equal(moneyDirection(Number.NaN), "flat");
  assert.equal(directionArrow(5), "▲");
  assert.equal(directionArrow(-5), "▼");
  assert.equal(directionArrow(0), "");
  assert.equal(directionSign(5), "+");
  assert.equal(directionSign(-5), "−");
  assert.equal(directionSign(0), "");
  // The arrow only prints with the rebuild's look on.
  assert.equal(arrowWhen(true, -5), "▼ ");
  assert.equal(arrowWhen(true, 0), "");
  assert.equal(arrowWhen(false, -5), "");
});

test("one token file: no stylesheet outside app/tokens.css holds a raw colour or a --life-/--tt- definition", () => {
  const sheets = [...walk("app"), ...walk("components")].filter((f) => f.endsWith(".css") && f !== "app/tokens.css");
  assert.ok(sheets.length > 50);
  for (const f of sheets) {
    read(f)
      .split("\n")
      .forEach((line, i) => {
        const code = stripComments(line);
        assert.equal(hasRawHex(code), false, `${f}:${i + 1} raw hex`);
        assert.equal(strayToken(code), null, `${f}:${i + 1}`);
      });
  }
});

test("tokens.css: the rebuild's look sits behind data-v2 and leaves today's values alone", () => {
  const css = read("app/tokens.css");
  const cut = css.indexOf("[data-v2],");
  assert.ok(cut > 0);
  const live = css.slice(0, cut);
  const v2 = css.slice(cut);
  // Today's look: the scale the older screens were drawn with, money in green and red.
  for (const decl of ["--r-xs: 6px;", "--r-sm: 8px;", "--r-md: 12px;", "--r-lg: 14px;", "--r-xl: 16px;", "--r-pill: 999px;", "--delta-up: var(--good);", "--delta-down: var(--bad);"]) {
    assert.ok(live.includes(decl), `live ${decl}`);
  }
  // The rebuild's look (the 2026-12-13 revision of docs/brand.md): 6px, 10px and 12px,
  // money out in coral and in in jade (the sign still says which way), the tab bar's pill untouched.
  const radii = [...v2.matchAll(/--(?:r|radius)-[a-z0-9]+:\s*([^;]+);/g)].map((m) => m[1]);
  assert.ok(radii.length > 20);
  for (const r of radii) assert.ok(["6px", "10px", "12px", "0px"].includes(r), `v2 radius ${r}`);
  assert.ok(!/--r-(tab(bar)?|switch):/.test(v2), "the tab bar and a switch keep their pill");
  assert.ok(v2.includes("--delta-up: var(--good);") && v2.includes("--delta-down: var(--bad);"));
  assert.ok(v2.includes("--color-up: var(--good);") && v2.includes("--color-down: var(--bad);"));
  // One declaration per token: nothing in the block is overridden further down it.
  const block = v2.slice(0, v2.indexOf("}"));
  const names = [...block.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((m) => m[1]);
  assert.equal(new Set(names).size, names.length, "a token is declared twice in the data-v2 block");
  // Every numbered radius a stylesheet reads is defined.
  const defined = new Set([...live.matchAll(/(--r-[a-z0-9]+):/g)].map((m) => m[1]));
  const used = new Set<string>();
  for (const f of [...walk("app"), ...walk("components")].filter((f) => /\.(css|tsx)$/.test(f))) {
    for (const m of read(f).matchAll(/var\((--r-[a-z0-9]+)[,)]/g)) used.add(m[1]);
  }
  for (const u of used) if (u !== "--r-doc") assert.ok(defined.has(u), `${u} is read but not defined`);
});

test("the flag: data-v2 comes from NEXT_PUBLIC_TABS_V2 only, and the public layout picks the header by it", () => {
  assert.match(read("lib/flags.ts"), /export const TABS_V2 = process\.env\.NEXT_PUBLIC_TABS_V2 === "1";/);
  assert.match(read("app/layout.tsx"), /data-v2=\{TABS_V2 \? "" : undefined\}/);
  // Phase 2: with the flag the public layout is the shared frame (flat header, four tabs); without it, the old header.
  const siteLayout = read("app/(site)/layout.tsx");
  const [withFlag, without] = [siteLayout.slice(siteLayout.indexOf("if (TABS_V2) {")), siteLayout.slice(siteLayout.lastIndexOf("return ("))];
  assert.ok(siteLayout.includes("if (TABS_V2) {"));
  assert.match(withFlag.slice(0, withFlag.indexOf("\n  }\n")), /<PublicHeader \/>[\s\S]*<SiteFooter \/>/);
  assert.match(without, /<SiteHeader \/>/);
  assert.doesNotMatch(without, /PublicHeader|SiteTabs/);
  // The flat header: no glass, no blur, no pill, nothing amber.
  const css = read("components/site/publicHeader.module.css");
  for (const banned of ["--glass", "backdrop-filter", "--r-pill", "--signal", "box-shadow"]) assert.ok(!css.includes(banned), banned);
});

test("the rulebook sits at the top of CLAUDE.md, word for word from docs/rebuild.md", () => {
  const plan = read("docs/rebuild.md");
  const start = plan.indexOf("```md\n# Finline rulebook") + "```md\n".length;
  const block = plan.slice(start, plan.indexOf("\n```", start));
  const claude = read("CLAUDE.md");
  assert.ok(block.length > 800);
  assert.ok(claude.includes(block), "the rulebook block is in CLAUDE.md unchanged");
  assert.ok(claude.indexOf(block) < claude.indexOf("# Architecture notes"));
  assert.ok(claude.startsWith("@AGENTS.md"));
});
