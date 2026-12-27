/**
 * Who a session is for (docs/care-pilot.md 3.1). The 社工 picks it when
 * opening a session; it lives on the session, never on a user and never as a
 * global flag. A player never chooses it and never sees it.
 *
 * Copy that has a care version sits next to its default line as
 * `{ default, care }`; `line()` picks one. Outside a care session every
 * screen reads `default`, so the site is exactly as before
 * (tests/careCopy.test.ts holds the default copy to a snapshot).
 */
export type Audience = "default" | "care";

/** A line with a care version. `care: null` means the line is left out in care. */
export interface AudienceText {
  default: string;
  care: string | null;
}

export type Copy = string | AudienceText;

export function isAudienceText(x: unknown): x is AudienceText {
  return typeof x === "object" && x !== null && "default" in x && "care" in x && typeof (x as AudienceText).default === "string";
}

/**
 * Care versions of lines that stay plain strings in their tables (so every
 * reader and the default copy are untouched): `careLine(default, care)` sits
 * where the default line is written, returns the default string, and records
 * the pair here. `line(str, "care")` then finds the care version.
 * docs/care-copy-audit.md lists every pair; tests/careCopy.test.ts holds
 * them to it.
 */
const CARE_LINES = new Map<string, string | null>();
/** Pairs registered twice with different care text; a test keeps this empty. */
export const CARE_LINE_CONFLICTS: string[] = [];

export function careLine(def: string, care: string | null): string {
  const had = CARE_LINES.get(def);
  if (had !== undefined && had !== care) CARE_LINE_CONFLICTS.push(def);
  CARE_LINES.set(def, care);
  return def;
}

/** Every registered pair, for tests and the audit check. */
export function careLines(): ReadonlyMap<string, string | null> {
  return CARE_LINES;
}

/** The text for this audience; null when the line is removed in care. */
export function line(text: Copy, audience: Audience = "default"): string | null {
  if (typeof text === "string") {
    if (audience !== "care") return text;
    const care = CARE_LINES.get(text);
    return care === undefined ? text : care;
  }
  return audience === "care" ? text.care : text.default;
}

/** Same as line() for a line that always has a care version (never removed). */
export function lineOf(text: Copy, audience: Audience = "default"): string {
  return line(text, audience) ?? (typeof text === "string" ? text : text.default);
}

/**
 * Every `{ default, care }` inside a value replaced by the audience's text.
 * Used by tests to render a whole copy table as one audience sees it.
 */
export function resolveAudience<T>(value: T, audience: Audience = "default"): unknown {
  if (isAudienceText(value)) return line(value, audience);
  if (Array.isArray(value)) return value.map((v) => resolveAudience(v, audience));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveAudience(v, audience);
    return out;
  }
  return value;
}

/** Words that name the situation; never shown anywhere in a care session (3.1). */
export const CARE_BANNED = ["安置", "孤兒", "弱勢", "院童", "機構"] as const;
/** Words a care line may not carry unless the audit kept the line as a fact (class a). */
export const PARENT_WORDS = ["爸媽", "媽媽", "爸爸", "父母", "家人"] as const;
