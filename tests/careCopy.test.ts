/**
 * The care pilot's copy guard (docs/care-pilot.md 3.1 and 8).
 * 1. The default audience reads exactly as before: the copy tables the audit
 *    touches, resolved for `default`, equal the snapshot taken before any
 *    care line existed, and every audited source line still carries its
 *    default words.
 * 2. line() and resolveAudience() pick the right text.
 * Refresh the snapshot only on purpose: UPDATE_CARE_SNAPSHOT=1.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { CARE_BANNED, CARE_LINE_CONFLICTS, PARENT_WORDS, careLines, line, lineOf, resolveAudience, type AudienceText } from "@/lib/audience";
import { PROLOGUE_CARDS } from "@/lib/lifeGame/prologueCards";
import { FRAUD_CARDS } from "@/lib/sims/fraud";
import { EVENT_TEXT } from "@/lib/lifeGame/eventText";
import { PRE_POST_QUESTIONS } from "@/lib/prePostQuestions";
import { HOOK_REVEALS } from "@/content/hookReveals";
import { SPEND_CATEGORIES } from "@/lib/sims/spending";
import { CHAPTERS } from "@/lib/lifeGame/chapters";

const ROOT = path.resolve(__dirname, "..");
const SNAP = path.join(ROOT, "tests/snapshots/care-default-copy.json");
const PATTERN = /爸媽|媽媽|爸爸|父母|家人|零用錢|回家|家裡|家長|法定代理人/;
const SCAN_DIRS = ["lib", "content", "components", "app"];

function tables() {
  return resolveAudience(
    {
      PROLOGUE_CARDS,
      FRAUD_CARDS,
      EVENT_TEXT,
      PRE_POST_QUESTIONS,
      HOOK_REVEALS,
      SPEND_CATEGORIES,
      CHAPTERS,
    },
    "default",
  );
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Every source line the audit looked at: file and its words (CJK runs of 2+). */
function auditedLines() {
  const rows: { file: string; words: string[] }[] = [];
  for (const d of SCAN_DIRS)
    for (const f of walk(path.join(ROOT, d))) {
      const rel = path.relative(ROOT, f);
      if (rel === "lib/audience.ts") continue;
      fs.readFileSync(f, "utf8")
        .split("\n")
        .forEach((l) => {
          if (PATTERN.test(l)) rows.push({ file: rel, words: l.match(/[\u3400-\u9fff\uff00-\uffef0-9,]{2,}/g) ?? [] });
        });
    }
  return rows;
}

if (process.env.UPDATE_CARE_SNAPSHOT === "1") {
  fs.writeFileSync(SNAP, JSON.stringify({ tables: tables(), lines: auditedLines() }, null, 1) + "\n");
}

const snap = JSON.parse(fs.readFileSync(SNAP, "utf8")) as { tables: unknown; lines: { file: string; words: string[] }[] };

test("default audience: the copy tables read exactly as before the care pilot", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(tables())), snap.tables);
});

const CARE_CALL = /\$?\{?careLine\(\s*"((?:[^"\\]|\\.)*)"\s*,\s*(?:"((?:[^"\\]|\\.)*)"|null)\s*\)\}?/g;
/** Source with every careLine("default", care) call read as its default text, the way the default audience sees it. */
const asDefault = (src: string) => src.replace(CARE_CALL, "$1");

/** Every careLine pair written in the source. */
function sourcePairs(): { file: string; def: string; care: string | null }[] {
  const out: { file: string; def: string; care: string | null }[] = [];
  for (const d of SCAN_DIRS)
    for (const f of walk(path.join(ROOT, d))) {
      const rel = path.relative(ROOT, f);
      if (rel === "lib/audience.ts") continue;
      for (const m of fs.readFileSync(f, "utf8").matchAll(CARE_CALL)) out.push({ file: rel, def: m[1], care: m[2] ?? null });
    }
  return out;
}

test("default audience: every audited source line still carries its default words", () => {
  const missing: string[] = [];
  for (const row of snap.lines) {
    const src = asDefault(fs.readFileSync(path.join(ROOT, row.file), "utf8"));
    for (const w of row.words) if (!src.includes(w)) missing.push(`${row.file}: ${w}`);
  }
  assert.deepEqual(missing, []);
});

test("line() picks the audience's text; null removes a line in care", () => {
  const t: AudienceText = { default: "爸媽說：月租從這個月起你自己付。", care: "生輔老師說：手機月租從這個月起你自己付。" };
  assert.equal(line(t), t.default);
  assert.equal(line(t, "care"), t.care);
  assert.equal(line("一樣的字", "care"), "一樣的字");
  const gone: AudienceText = { default: "只在一般版", care: null };
  assert.equal(line(gone, "care"), null);
  assert.equal(lineOf(gone, "care"), "只在一般版");
  assert.deepEqual(resolveAudience({ a: [t, "x"], b: { c: gone } }, "care"), { a: [t.care, "x"], b: { c: null } });
});

test("care lines: no care text names the situation or assumes parents", () => {
  const pairs = sourcePairs();
  assert.ok(pairs.length >= 60, `expected the audit's care lines, found ${pairs.length}`);
  const bad = pairs.filter((p) => p.care && [...CARE_BANNED, ...PARENT_WORDS].some((w) => p.care!.includes(w)));
  assert.deepEqual(bad, []);
});

test("care lines: one care text per default line, and the registry agrees with the source", () => {
  assert.deepEqual(CARE_LINE_CONFLICTS, []);
  const seen = new Map<string, string | null>();
  for (const p of sourcePairs()) {
    if (seen.has(p.def)) assert.equal(seen.get(p.def), p.care, `two care versions for ${p.def}`);
    seen.set(p.def, p.care);
  }
  // Tables this test imports registered their pairs on import.
  for (const [def, care] of careLines()) assert.equal(seen.get(def), care);
  assert.equal(line("家人", "care"), "室友");
  assert.equal(line("爸媽說：月租從這個月起你自己付。399 的夠用，599 的流量多一倍。", "care"), "生輔老師說：手機月租從這個月起你自己付。399 的夠用，599 的流量多一倍。");
});
