# Pre-pilot Phase 4: cleanup

Branch `fix/pre-pilot-4`, stacked on `fix/pre-pilot-3`. Date 2026-12-05.

## 1. ESLint: 0 problems (was 5 errors and 10 warnings)

**Errors.**

| Where | Rule | Fix |
|---|---|---|
| `app/(app)/(tabs)/life/page.tsx` | impure `Date.now()` during render | The streak's dates are read by `streakDays()`, a helper outside the component. Reading the clock is the point here: the page is rendered on the server for each visit. Same dates as before. |
| `components/life/LifeRoom.tsx` | `setState` in an effect (the sky) | `useSyncExternalStore(subscribeSky, skyNow, daySky)`. The server and the first browser render both draw day, so hydration still matches. Then the phone's own hour shows, rechecked every ten minutes as before. |
| `components/life/LifeTour.tsx` | `setState` in an effect (back to step 1 on open) | Set during render when `open` turns true, React's documented pattern for state that follows a prop. Same behaviour, one render fewer. |
| `lib/db.ts` (`createLineTest`) | `let` never reassigned, twice | `const`. |

**Warnings** (all were unused names or a stale directive):
- `onboarding/goal/page.tsx`: `RECOMMENDED_ORDER`
- `Module3.tsx`: `Bullets`
- `scripts/check-mode-completion.ts`: `ModuleProgress`
- `tests/e2e/hiddenTab.mjs` and `station.mjs`: `stepHeading`
- `tests/e2e/play5.mjs`: `playTurn`
- `tests/e2e/journey.mjs`: `r`
- `tests/lifeCharacter.test.ts`: `_c`, `_a`. Now built with `delete`, same objects.
- `app/layout.tsx`: an `eslint-disable` comment that no longer disabled anything.

## 2. Credits

- **The body is credited as "Interactive character"** by baitangzi20041012, on `/credits`, in `lib/credits.ts` and in `docs/assets.md`:
  - licence **CC BY 4.0**, linked to https://creativecommons.org/licenses/by/4.0/
  - the source link to the artist's Rive page
  - our list of changes: 「原本的頭拿掉，換成下面四個人物的頭；手和上衣換成每個人物的顏色；男生角色改成較寬的上身、較粗的手腳、直筒長褲和不同的鞋子，站姿改成雙腳打開、身體站直。骨架和動作（待機、揮手、緊張）沒有改。」
- **The word "Duolingo" is gone from our own text:**
  - the credit's name and its changes text
  - `docs/assets.md` (the table row and the note)
  - the comment in `lib/lifeCharacter.ts`
  - a code comment in `components/InvestReplayWidget.tsx`
- **It remains in two kinds of places:**
  - **The artist's page address** (`…/15790-29762-interactive-duolingo-character/`). The address is theirs, and CC BY wants the link. On `/credits` the link text is 「Rive 社群上的原始檔」, so the word isn't shown on the page.
  - **Old reports in `docs/archive/`.** These are records of what was written at the time; I didn't rewrite history.
- **A new test (`tests/lifeCharacter.test.ts`)** checks:
  - the body's name, licence and licence link
  - that every credit's own fields have no "Duolingo"
  - that `docs/assets.md`, with addresses removed, has none
- **The art is unchanged.** No `.riv` file was touched.
- **The second Rive file** ("Choose your character!" by anaruedalastra) still says "CC BY". I didn't re-check its version on its page in this phase; its licence link already points to 4.0.

## 3. Remote branches (read only; nothing deleted)

Run on 2026-12-05 after `git fetch`. "Merged" means the branch tip is inside `origin/main`.

| Branch | Last commit | Fully merged into main? |
|---|---|---|
| main | 2026-12-05 | n/a |
| life/phase-5 | 2026-12-05 | yes |
| life/phase-4 | 2026-12-05 | yes |
| life/phase-2 | 2026-12-05 | yes |
| life/phase-1 | 2026-12-05 | yes |
| fix/pre-pilot | 2026-12-05 | no, 1 commit ahead (Phase 1, PR #12, open) |
| fix/pre-pilot-2 | 2026-12-05 | no, 2 ahead (Phases 1 and 2, PR #13, open) |
| fix/pre-pilot-3 | 2026-12-05 | no, 3 ahead (Phases 1 to 3, PR #14, open) |
| life/phase-0 | 2026-12-03 | **no**, 1 commit: "docs(life): Phase 0 audit and plan for Finline 人生", 10 doc files that aren't in main |
| chore/public-cleanup | 2026-11-17 | yes |
| feat/teachers | 2026-11-14 | yes |
| feat/spec-v2 | 2026-11-03 | yes |
| feat/product | 2026-11-02 | yes |
| feat/flow-v2 | 2026-10-25 | yes |
| feat/design-e | 2026-10-24 | yes |
| fix/playtest-05 | 2026-10-18 | yes |
| feature/…-pitch-build (a pitch branch; its full name has a partner name, which check:names keeps out of the repo) | 2026-09-07 | yes |
| feature/gamification-passport | 2026-08-16 | yes |
| redesign/qidian-platform | 2026-08-07 | **no** by ancestry: one merge commit (PR #3, google-sign-in), but its content is all in main (empty diff) |
| feature/google-sign-in | 2026-08-07 | yes |
| feature/dashboard-ab-test | 2026-08-07 | **no**, 4 commits: a dashboard map-vs-card-grid A/B pilot screen and a `seen_ab_dashboard_test` flag. Never merged; 8 files differ. |

- **Safe to delete when you want:** every "yes" row, and redesign/qidian-platform (nothing in it that main lacks).
- **Look before deleting:**
  - life/phase-0, which holds the Phase 0 plan docs
  - feature/dashboard-ab-test, which holds unmerged work, probably abandoned
- `redesign/finline-life` isn't on the remote. It was never pushed, as intended.

## 4. Migration 28 (`supabase/migration-28-life-context.sql`)

**What it does.** It adds one column, `context text not null default 'course'`, to three tables (`task_results`, `simulation_runs`, `line_tests`), each with a check constraint allowing only `'course'`, `'life'` or `'practice'`.
- `course`: played in 課程. That is every row from before this migration.
- `life`: played as a chapter of 人生 (a chapter's quick questions go in `line_tests`).
- `practice`: a replay in 練習. It never feeds the life and is left out of the life's reads.

The migration is additive and idempotent. Existing rows become `course`, and RLS is unchanged (on, no policies).

**Without it, nothing breaks.** The code checks for it:
- A 練習 run is stored without its context, so it reads as a course run.
- A chapter's quick questions aren't stored at all, so they can't shadow the course's pre and post tests.
- Every read treats a missing context as `course`.

**So if it isn't applied:** practice replays count as course results, and 人生's chapter quiz answers are lost.

**Check whether it's applied** (Supabase SQL editor):
```sql
select count(*) = 3 as migration_28_applied
from information_schema.columns
where table_schema = 'public'
  and column_name = 'context'
  and table_name in ('task_results', 'simulation_runs', 'line_tests');
```
For more detail (expect three rows of each):
```sql
select table_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and column_name = 'context'
  and table_name in ('task_results', 'simulation_runs', 'line_tests');

select conname from pg_constraint
where conname in ('task_results_context_check', 'simulation_runs_context_check', 'line_tests_context_check');
```
Note: `supabase/bundles/production-migrations-21-26.sql` stops at 26. 27, 28 and (new) 29 are applied one file at a time. Phase 3 fixed `migration-28-life-context-down.sql` so it can run twice.

## Checks

- `npm run check`: 274 pass, 0 fail (the new credits test included); check-content 0 errors.
- `npx tsc --noEmit`: clean.
- `npx eslint .`: **0 problems**.
- `npm run build`: passes.
- `npm run check:names`: 0 hits.
- In the browser (dev server, landing at 19:00 Taipei time): the room drew the night sky (`#16213d`) after the server's day, with no hydration error. `/credits` shows 「Interactive character」, 「CC BY 4.0」 and 「Rive 社群上的原始檔」; the page text has no "Duolingo". The tour's restart was not tried in a browser.
