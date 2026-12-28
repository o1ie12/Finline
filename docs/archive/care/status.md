# Care pilot status (section 0)

Checked 28 December 2026 against `main` at `bede9d1`, after `git fetch --all`. Spec: `docs/care-pilot.md` (the full build spec, saved today over the earlier one). No code changed for this check.

## What git shows

- **Branches** (local and remote): `care/copy` (e65589a, 2026-12-27, 「feat(care): care versions next to every audited line」) and `care/session` (bede9d1, 2026-12-27, 「docs(care): care line count in the phase 1 report」). Both are merged into `main`. On 2026-12-28 Oliver said "push to main", and main was fast-forwarded to `care/session` with no pull request. There are no `pass/*` branches.
- **Pull requests** from `care/*` or `pass/*`: none, open or merged.
- **Worktrees:** `.claude/worktrees/care-copy` is on `care/session` at bede9d1 and has no uncommitted changes. `.claude/worktrees/life-phase-1` is on `feat/landing-v2` (the closed PR #33). The other worktrees are older and unrelated.
- **On main:**
  - `docs/care-copy-audit.md`
  - `docs/session-guide.md`
  - `docs/archive/care/phase-1-report.md` and `phase-2-report.md`, plus 23 screenshots
  - the routes `/s`, `/session/host`, `/session/guide` and `/session/[code]/view`
  - `line(text, audience)` and `careLine()` in `lib/audience.ts`
  - `NEXT_PUBLIC_CARE_PILOT`, read in `lib/flags.ts` as `CARE_PILOT`
  - `supabase/migration-38-care-sessions.sql` and its down file, written, NOT applied. These are the only migrations added after `fef8543`.
- **Not anywhere:**
  - `docs/care-facts.md`, `docs/care-games.md`, `docs/care-content-plan.md`, `docs/runbooks/restore.md`, `docs/archive/passes/*`
  - `/session/print`, `/session/[code]/report`, `/clinic`
  - `docs/passes.md` (nothing to delete)
- **Tests at 2027-01-02** (process clock shifted to 2027-01-02 10:00 Taipei, full suite, on bede9d1): 455 pass, **2 fail**.
  - `tests/sourcesFresh.test.ts` fails: 「securitiesTax: the rule in the note ended 2026-12-31」.
  - `tests/onboarding.test.ts:45` 「starterMonthlyLeft uses NT$32,000…」 fails, expected 15452, got 15419. The pay deductions move to the 2027 tables on 1 January and the test expects the 2026 figure. The spec does not list this one; it belongs to Pass B.

## The table

| Item | Branch | Status | Evidence | Next step |
| --- | --- | --- | --- | --- |
| B: Jan 1 break, security review, flaky tests, restore runbook | `pass/safety` | not started | No branch. Two tests fail at 2027-01-02 (above). No `docs/runbooks/restore.md`, no `docs/archive/passes/security-review.md`. | Start now: 4 days to 1 January. Both failing tests are in scope. |
| P1: audience setting, copy audit, care lines | `care/copy` | merged, review still owed | `lib/audience.ts`, `docs/care-copy-audit.md` (71 rows), 63 care lines (e65589a), `tests/careCopy.test.ts`. On main without a PR. The audit's stop was skipped on Oliver's word ("do everything, build build"). | Continue on `care/copy`: add the new spec's `fallback` yes/no column to the audit. Ryan's read-aloud of every care line is still owed. |
| P1b: safety net, "asking for your stuff" game, documents game, 十八歲之後 track | `care/content` | not started | No branch, no `docs/care-content-plan.md`. | Starts after the P1 audit (with the fallback column) is approved. Step 1 is the plan only. |
| P2: session host, join, playlist, before/after, 社工 view, friendliness, end screen, guide | `care/session` | merged, parts missing | `app/(care)/*`, `app/api/care/*`, `lib/care/*`, `components/care/*`, `tests/careSession.test.ts`, `tests/e2e/care-e.mjs`, phase-2 report (bede9d1). Flag off, migration-38 not applied. | Continue on `care/session`. Missing: the take-home end screen with save as image (5.4), the 「想繼續玩」 link (needs P1b's track), and the safety-net change in 第一個月 (needs P1b). Hosting needs any signed-in account; the site has no teacher role. |
| A: facts for turning 18 | `pass/facts` | not started | No branch, no `docs/care-facts.md`. | Can start now (research only). |
| P3: two turning-18 games | `care/eighteen` | not started | No branch, no `docs/care-games.md`. | Waits for the 社工's list. |
| C: paper backup | `pass/print` | not started | No branch, no `/session/print`. | After the P1 audit is approved. |
| D: speed on cheap phones | `pass/speed` | not started | No branch, no report. The phase-2 report notes the motion library still loads on `/s` through the root layout. | The report can start now; fixes come after P2, which is already merged. |
| E: accessibility | `pass/a11y` | not started | No branch, no report. | The report can start now; fixes come after P2. |
| I: one-page session report | `pass/impact` | not started | No branch, no `/session/[code]/report`. | Can start: P2 is merged. |
| P4: device walk, by 15 Jan | `care/ready` | not started | No branch. Needs migration-38 applied and the flag on in Preview, plus the home's devices. | Plan the walk once Ryan knows the devices. |
| F: content audit, read only | `pass/content-audit` | not started | No branch, no `docs/archive/passes/content-audit.md`. | Can start now. |
| G: senior phone clinic kit | `pass/clinic` | not started | No branch, no `/clinic`. | Can start now. |
| H: landing v2 | `pass/landing-v2` | closed on another branch | Built on `feat/landing-v2` (1cc9047, worktree `life-phase-1`) as PR #33. Oliver closed it on 2026-12-27 ("abandon the 3d animated landing page its redundant"). The branch is kept. | Oliver decides: the spec parks it, but he abandoned it. If it reopens, continue `feat/landing-v2` rather than start `pass/landing-v2`. |
