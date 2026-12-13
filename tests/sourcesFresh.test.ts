/**
 * A legal figure must not read as current after nobody has looked at it for a
 * year: every source's checkedOn is at most 12 months old, and a source with
 * an end date (validThrough) fails the day after it. When this fails, read
 * the source again, fix the figure if it moved, then update the date.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SOURCES, type Source } from "@/content/sources";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AGE_MONTHS = 12;

/** The problems with the sources on a given day; empty when all are fresh. */
export function staleSources(sources: Record<string, Source>, today: string): string[] {
  const out: string[] = [];
  for (const [id, s] of Object.entries(sources)) {
    if (!DAY.test(s.checkedOn)) out.push(`${id}: checkedOn is not YYYY-MM-DD`);
    else {
      const limit = new Date(`${s.checkedOn}T00:00:00Z`);
      limit.setUTCMonth(limit.getUTCMonth() + MAX_AGE_MONTHS);
      if (today > limit.toISOString().slice(0, 10)) out.push(`${id}: checked ${s.checkedOn}, more than ${MAX_AGE_MONTHS} months ago`);
      if (s.checkedOn > today) out.push(`${id}: checkedOn is in the future`);
    }
    if (s.validThrough !== undefined) {
      if (!DAY.test(s.validThrough)) out.push(`${id}: validThrough is not YYYY-MM-DD`);
      else if (today > s.validThrough) out.push(`${id}: the rule in the note ended ${s.validThrough}`);
    }
  }
  return out;
}

const taipeiToday = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

test("sources: the rule itself, on fixed dates", () => {
  const s = (over: Partial<Source>): Record<string, Source> => ({ a: { title: "t", issuer: "i", url: "u", note: "n", checkedOn: "2026-01-15", ...over } });
  assert.deepEqual(staleSources(s({}), "2027-01-15"), []);
  assert.equal(staleSources(s({}), "2027-01-16").length, 1);
  assert.deepEqual(staleSources(s({ validThrough: "2026-12-31" }), "2026-12-31"), []);
  assert.equal(staleSources(s({ validThrough: "2026-12-31" }), "2027-01-01").length, 1);
  assert.equal(staleSources(s({ checkedOn: "2026-1-5" }), "2026-02-01").length, 1);
});

test("sources: every legal source was checked within 12 months and none has passed its end date", () => {
  assert.deepEqual(staleSources(SOURCES, taipeiToday()), []);
});
