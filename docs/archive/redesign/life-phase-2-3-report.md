# 人生 Phases 2 and 3: first run, the home screen, one life with chapters

Branch `life/phase-2` (Phases 2 and 3 together: the home screen only has something to show once the life exists, so they share one branch and one PR). Behind `NEXT_PUBLIC_LIFE_MAIN`; with the flag off nothing a student sees changes, except that pre/post tests are now scored on the server (below).

## What a student does

1. **First run** (`/life/start`, about a minute): the Phase 1 character with live preview, swatches and 隨機; a nickname (the existing name rules plus a rude-word filter, behind the flag); 普高 or 高職 and which 科. Nothing else is asked. 開始 goes straight into the first chapter.
2. **Chapter** (`/life/chapter/<line>:<part>`): the life moment and one line about it, 「看完整單元」 to the module in 課程, three quick questions (part 1 only; they are the line's pre-test), then the line's own station at `/line/<slug>/station/<n>?life=<key>`, which now returns to the chapter. The last part asks the same three questions again (post-test). Scored on the server from the chosen options; `line_tests` rows marked `context = 'life'`.
3. **Home** (`/life`): time and age, where they live (in words, see gaps), the character with its mood, six money facts (現金, 存款, 負債, 緊急預備金, 投資, 信用紀錄 → a 聯徵-style sheet), the five skills 賺 管 借 守 長 as levels, one main button, the phone, milestones, the chapter route in MRT line colors.
4. **A month** (high school): payday opens the slip (part-time 勞保, 健保 with the parents, optional 勞退自提) plus 零用錢, and asks how much to save first; the month's message arrives on the phone; the month ends with what came in, what was saved and the phone bill. 「如果當初」 after a big choice shows the other choices side by side from a copy of that month, then disappears.
5. **Birthdays** (June): best choice, worst choice, net-worth change.
6. **Bridge** (18 to 22): university or work, one card a year, chapters for 信用線, 學貸線, 租屋線, 職涯線 part 2, 詐騙線 part 4. 開始工作 starts the existing adult engine with the bridge's cash and savings.
7. **Adult life**: the existing turn screen (`/turn`). Chapters open on their turns (保險, 租屋, 報稅, 投資 when the emergency fund reaches 3 months, 創業 optional, 財務決策 at turn 36); a waiting chapter holds the next payday.
8. **練習** (`/practice`): every line's simulation alone, with `?practice=1`; those runs are stored as practice, never complete a line, never touch the profile and are never read by the life.

## The chapter map (`lib/lifeGame/chapters.ts`)

| Line | Parts (station → moment) |
|---|---|
| 消費線 | 1 → 高二 Sept, first month managing money; 2 → Nov, first pay |
| 詐騙線 (never announced) | 9 → Dec sneakers; 10 → Jul job ad; 11 → 高三 Dec friend's account; 12 → bridge yr 2 「地檢署」 call; 13 → adult turn 3 |
| 存錢線 | 3 → Jan, a goal; 6 → May, time and interest |
| 報稅線 | 21 → May, the 扣繳憑單; 19 → adult turn 10, first own filing |
| 職涯線 | 39 → June, before summer; 40 → bridge yr 4, first full-time job |
| 信用線 | 4 → turning 18, first installment offer; 7 → bridge yr 3, first bill |
| 學貸線 (university) | 14 → yr 1; 15 → yr 2 |
| 租屋線 | 24 → yr 1 (university); 25 → adult turn 5 |
| 保險線 | 29 → adult turn 1, the slip's 勞健保; 30 → turn 8 |
| 投資線 | 5 → emergency fund ≥ 3 months; 8 → turn 18 |
| 創業線 (optional) | 34 → from turn 12 |
| 財務決策線 | 41 → turn 36 |

Changed in Phase 5: a chapter about the month's own message (消費線 2, 詐騙線 1–3, 存錢線 1) now opens once that message is answered, not at the start of the month; 消費線 2 is 「記下這個月的錢」 and 報稅線 1 is 「五月，報稅季」 (`after: "card"`, see `life-phase-5-report.md`).

A chapter uses only a line's existing stations; no content is copied. A prologue moment that has passed (a save adopted as an adult) is not reopened in the life: those stations stay in 課程.

## Server and data

- **One save, one life.** `life_game_saves.state.story` (STATE_VERSION 2, `migrateState` reads v1 saves as `story: null`). `loadLife` adopts a save without a story: a save that never played becomes a fresh life from 高二, one already under way becomes an adult life with nothing to onboard. Class team saves keep `story: null` and play exactly as before.
- **The browser sends choices only.** `/api/life/action` takes a story action (`StoryActionSchema`); `/api/life/chapter/[key]` takes `pre`, `start` or `finish` with chosen options. Money, slips, scores and chapter results are worked out on the server. The view never contains a choice's `safety` or the seed (tested).
- **Adult guard.** `/api/life-game/action` refuses with `not_adult` before the life reaches 22 and `chapter_waiting` at a payday with a chapter waiting; after each adult action it logs recap choices, birthdays and opens due chapters.
- **Finishing a chapter** requires the station to be completed in `module_progress` (the same rule as 課程: a pass or the second attempt), adds to its skill, and on the last part calls `recordLineCompletion`, so teacher pages see the line complete. Chapter finishes and new months bump `daily_activity`.
- **Pre/post scoring moved to the server** (the brief's "fix that first"): `/api/line-test` takes `answers` and scores them with `scoreAnswers`; a body with only `score` is refused. This applies with the flag off too.
- **Migration 28** (`context` on `task_results`, `simulation_runs`, `line_tests`; down file; in `run-redesign-migrations.sh`). Code falls back when the column is missing.

## Tests

`tests/lifeStory.test.ts` (14): every chapter part points at a real station with a lesson; onboarding and the waiting chapter; payday and month-end money; the part-time slip against `TAX_YEAR.payroll`; the job's first slip; 如果當初 is pure and leaves the real life unchanged; scams; chapters open at their months and the prologue ends at graduation with two birthdays; the bridge and the adult hand-off; the v1 migration and adoption; the adult guard; quick questions (same three, server scoring, malformed answers refused); the view hides scores and the seed; the nickname filter. `npm run check`: 250 tests pass. Screens: `ONLY=life PW_CHANNEL=chrome node scripts/check-screens.mjs <dir>`, 19 screens, 0 errors; shots in `life-phase-2/`.

I played the first month in the browser at 375×812: first run, chapter questions (scored 3/3 on the server), the station opening inside the life with its exit back to the chapter, finishing the part, payday with save-first, the phone-plan message, month end, 如果當初, the next month.

## Figures

Real: hourly minimum wage NT$196 and monthly NT$29,500 (sources item 1), the payroll rates already in the game. New in `docs/sources.md`: item 27 (健保 for a part-timer under 12 hours a week, verified) and item 28 (the 勞保 part-time bracket NT$11,100: the bracket is in the 115年 table, the part-time 備註 is **still to read on bli.gov.tw before launch**). Everything else in the prologue and bridge is labelled 示意.

## Gaps and questions for you

1. **No room art.** The kit has no scenes, so the place is a label on a plain panel (「家裡，你的房間」, 雅房, 套房). Per the brief I did not draw rooms. Do you want me to look for licensed room scenes (CC0/CC BY) to match the Rive character, or will you supply them?
2. **Milestones are badges, not outfits.** RULE 6 keeps the character's look to the parts the student chose, so milestone unlocks show as badges on the home screen. If you want cosmetic outfits as rewards, the rig would need outfit variants (the current file has one outfit).
3. **The chapter runs the station as it is.** Stations read the student's profile (goal, career) but not yet the life's numbers (allowance, cash). Making a station read life state is a per-station change in `lib/tasks`; I have not done it.
4. **Quick questions** are kept out of the course's pre/post comparison (`getLineTests` filters `context = 'life'`), because 3 questions are not comparable with the full bank. Teacher pages still see the line complete. Tell me if they should count in the comparison too.
5. **Student loan into the adult life.** The adult engine takes the repayment from 學貸線's simulation run; a university path whose student never ran that simulation starts adult life without a repayment.
6. **Practice detection** uses the page URL (`?practice=1` in the referrer) because the simulations' own request bodies are shared with 課程. Good enough for marking; a client could leave it off and its run would count as a course run, which is the old behaviour.
7. The station itself still names its line (詐騙線's stations say 詐騙). The life never announces it; the station's own content does.
