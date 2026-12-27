# Care pilot, Phase 1 report: the care audience and the copy audit

Branch `care/copy`, 27 December 2026. Spec: `docs/care-pilot.md` section 3.

## What changed

- `lib/audience.ts`: `Audience = "default" | "care"`, `line(text, audience)`, and `careLine(default, care)`. `careLine` sits where a default line is written, returns the default string and records the care version, so every table, type and reader is unchanged; `line(str, "care")` finds the care version. `{ default, care }` objects work too, for new copy.
- `docs/care-copy-audit.md`: 71 rows (67 parent-word hits plus the home and allowance lines that assume a family), class a/b/c, care text, reason.
- 63 care lines in 26 files, next to their defaults (a few audit rows share one line): section A (what the session shows) and section B (courses and later life). Class (c) lines are registered as `null`.
- `tests/careCopy.test.ts`: the default copy against a snapshot taken before any care line existed (the copy tables, and every audited source line read as the default audience sees it); no care line names the situation or assumes parents; one care version per default line.

## The stop point

The spec stops here for Ryan's read-aloud. Oliver asked on 27 December to build without waiting, so the lines are in the code. Nothing shows them unless a care session is open, and care sessions exist only with `NEXT_PUBLIC_CARE_PILOT=1`. **The read-aloud still has to happen before that flag goes on in production.** A changed line is a one-string edit next to its default.

## Skipped, and why

- Row 66, the `family_help` life event: leaving an event out in care needs the life engine's event draw to know the audience. A care session never reaches age 22. Written in the audit.
- Section B lines are in place but nothing reads them with the care audience yet: no care session includes a course. If one ever does, the course screens need to pass the session's audience to `line()`.
- The lines that are class (a) keep their text.

## Open questions

1. Is 生輔老師 the word the kids at this home use (rows 6, 13, 14)?
2. How are the home's kids insured, so the pay slip's 健保 note (row 11) is true for them?
3. Row 7 (the 法定代理人 signs the consent) needs a `content/sources.ts` entry (勞基法 §46) before it ships.
4. 住家裡 as the cheapest housing in the adult game (audit section D, question 4).
