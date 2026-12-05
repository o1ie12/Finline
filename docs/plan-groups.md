# Plan: 組隊, weekly boards and 徽章 (Phase 0)

2026-12-05. Branch `groups/phase-0`, from main at 3d3c0df. No code is changed in this phase.

The preconditions are met: the security work is on main (`lib/rateLimit.ts`, migration 29, the coach caps). The latest migration is 29, so this build uses **30** (the ledger, Phase 1) and **31** (groups, Phase 3).

## The spec's facts, checked against the code

| Fact | Holds? | Where |
|---|---|---|
| `submitTask` counts earlier rows to get `attempt`, then inserts, with no unique index | Yes | `lib/tasks/submit.ts` 69–76 and 111; migration 24 has only a plain index on (student_id, task_set_id) |
| A station is done on a pass or on attempt 2; `task_results` has no `passed` | Yes | `submit.ts` 129 |
| `/api/task/check` scores one step, returns its key and stores nothing | Yes | `lib/tasks/check.ts` `checkStep` |
| `scoreGuest` returns the key with one shared draw (`GUEST`, attempt 1) | Yes | `check.ts` 66–89 |
| `GuestSync` submits with `guest: true`, and any signed-in student can send it | Yes | `components/player/GuestSync.tsx` 28; `submit.ts` 82 only checks `isOpenLesson` |
| `scoreTask` passes any task with `total === 0` | Yes | `scoring.ts` 346 |
| `submitTask` doesn't write `context`, and `?life=` doesn't reach `/api/task` | Yes | The station page reads `life` only for the continue link (`station/[n]/page.tsx` 85) |
| `firstPay`, `scamRefused`, `chapterAll` go through `addMilestone` | Yes | `story.ts` 463, 494, 518 |
| `dca`, `debtFree`, `ef3` are pushed in `logAdultChoices` | Yes | `story.ts` 723, 728, 732 |
| Nothing awards `saverYear`; `story.ts` is pure | Yes | |
| Chapters write quick questions to `line_tests` with `context='life'`; `chapterStep` gives a skill point when post beats pre | Yes | `lifeServer.ts` 163, 178–179 |
| `resetSolo` wipes milestones, no cooldown | Yes | `server.ts` 102 |

Two more found while reading:
- 人生's chapter stations are played on the course's own station page (`/line/<slug>/station/<n>?life=<key>`) and submitted to `/api/task` like any station. So they already go through `submitTask` and will count by the same rule with no extra path. `chapterStep("finish")` only checks that the station is done.
- `scripts/render-share-images.mjs` calls `chromium.launch()`, which needs Playwright's downloaded browser. That cache is gone on this Mac. The card script will launch with `channel: "chrome"`.

## 1. "First answer per step", with the least new storage

**Only attempt 1 can ever count**, so only attempt 1 needs its first answers kept. That keeps the table small.

**The table (migration 30): `task_first_answers`**

| Column | Type |
|---|---|
| `student_id` | FK, ON DELETE CASCADE |
| `task_set_id` | text |
| `step_id` | text |
| `correct` | boolean |
| `answered_at` | timestamptz, default now() |

- The primary key is (student_id, task_set_id, step_id). The attempt isn't in the key, because the row only exists for attempt 1.
- RLS on, no policies.

**At check.** `checkStep` writes the row only when all of these hold:
- a student is signed in
- the lesson is a `station` with a `stationId`
- the computed attempt is 1
- the step is scored

The insert is `on conflict do nothing`, so the first answer stays. It happens *before* the key is returned, which closes the two-tab cheat: you can't see a key without your answer being kept first. `correct` means full credit (`credit ≥ 1 − EPS`), the same test the review folder uses for "has it right" (`lib/review.ts`, `FULL`).

**At submit.** A step was right first time if its row says so. A step that was never checked uses the submitted answer. `clean_first_try` is true only when every scored step was right first time.

**If the insert fails** (migration missing, network): log it, return the key anyway. Without the migration nothing counts at all, so no hole opens.

**The unique attempt index.** Existing rows may already share an (student_id, task_set_id, attempt), from two quick submits. Migration 30 first renumbers only the groups that have duplicates: `row_number() over (partition by student_id, task_set_id order by created_at, id)`. Then it adds `unique (student_id, task_set_id, attempt)`.
- Groups without duplicates keep their numbers.
- Renumbering by time keeps "the latest attempt" correct for the review folder, which picks the highest attempt.
- The copy of `attempt` inside `result` jsonb isn't rewritten. Nothing reads it for ordering.

`insertTaskResult` then retries on a unique violation (23505) with the next number, up to 3 times.

## 2. How many station tasks really vary

There are 42 station tasks across the 12 lines (counted from `allLineContent()`).

| What differs between two students | Tasks |
|---|---|
| A real draw (`drawCount`: different items to rate) | 1 (`xinyong.bank.v1`) |
| The right answer depends on the student's own goal (`correctNearest`) | 2 (`cunqian.compound.v1`, `xinyong.statement.v1`) |
| Only the order of options, reasons or items is shuffled | 39 |

So for 39 of 42 stations, a friend can tell you the answers. The shuffle only changes the order; the option text is the same. The ledger can't stop that. What limits it:
- the time floor (20 s per scored step)
- 3 counted clears a day
- the board showing a goal line, not a race

Real question pools are content work, and the spec parks them. **Accept this for the pilot**, and watch the "rushing" columns in the pilot report.

## 3. Elapsed time on the server: a signed "opened at" token

**Minting it.** The station page is rendered on the server for each visit (it awaits `searchParams`). For a signed-in student it mints:

```
openToken = base64url(taskSetId) . openedAtMs . HMAC(secret, studentId | taskSetId | openedAtMs)
```

**Using it.**
- It passes the token to the player.
- The player sends it back with the submit.
- `submitTask` checks the HMAC and the student, then sets `elapsed_ms = now − openedAtMs`.

**Failure cases.** A missing, foreign or forged token gives `elapsed_ms = null`, and null never counts. An old token only makes elapsed longer, so replaying it can't help anyone rush.

**The secret.** `SCORE_TOKEN_SECRET`, falling back to the service-role key, the same way `limitKey` does now. Dev uses a fixed string.

**No storage, no new route.** The rule: `elapsed_ms ≥ 20 000 × (number of scored steps)`, as one constant, `MIN_MS_PER_STEP`.

## 4. Where milestones are diffed

Every save of a solo life goes through `persist()` in `lib/lifeGame/server.ts`, except the two noted below. `persist(save, state)` holds both sides: `save.state.story.milestones` (before) and `state.story.milestones` (after).

**The plan.** Diff inside `persist`, after the update succeeds. For each milestone that is new and maps to a 徽章, write the event and the badge. Nothing goes in `story.ts`.

| Server action | Saves through | Covered by the diff in `persist` |
|---|---|---|
| `loadLife` (first story on an old save) | `persist` | yes (milestones start empty) |
| `lifeAction` (`/api/life/action`): `firstPay`, `scamRefused` | `persist` | yes |
| `chapterStep` (`/api/life/chapter/[key]`): `chapterAll` | `persist` | yes |
| `/api/life-game/action` + `afterAdultAction`: `dca`, `debtFree`, `ef3` | `persist` | yes |
| `resetSolo` (`/api/life-game/reset`) | `updateLifeSave` | no milestone is gained; writes the `reset` event and enforces the cooldown |
| `revealWithReadiness` (task submit) | `updateLifeSave` | changes only `readiness.named`; no diff needed |
| Class team saves (`persistClassTeam`) | own path | excluded: a team life is shared, not one student's |

One badge, **錢途全通**, doesn't come from the life. It is checked where a line completion is written (`recordCompletionIfDone` and `chapterStep`'s `recordLineCompletion`). When every line in `LINES` is in the student's `line_completions`, the badge is awarded.

## 5. Disagreements and decisions for the owner

I picked a default for each so the build can go on. Change any of them and I'll redo that part.

1. **Open first modules leak their keys to logged-out checks.**
   - The first module of each line can be checked without an account, and that check stores nothing.
   - A student could check in a private window, then answer correctly while signed in.
   - *Default:* accept it. It is 12 stations, capped at 3 a day.
   - *Alternative:* first modules never count, which would make a new student's first week worse.
2. **Shared answers between friends** (section 2). *Default:* accept for the pilot, measure the rushing.
3. **"Correct" means full credit on every scored step.** Sort and rate steps give partial credit, so a station can pass at 0.6 without being clean. *Default:* strict, as the spec reads.
4. **The 20 s per scored step floor** may leave out a few fast honest students. *Default:* keep it. The pilot report shows the median time per step, so it can be tuned.
5. **Old clears and old milestones.**
   - *Default:* no backfill of station clears. Old rows have `clean_first_try = null`, so the first board week starts at zero for everyone.
   - *Default for badges:* backfill from milestones already in solo saves, in migration 30. Badges are shown, not scored, so this is fair and gives existing students something on day one.
   - *Alternative:* no badge backfill.
6. **The reset cooldown** fails open if the ledger can't be read, consistent with "a ledger failure never breaks a turn". The worst case is an extra reset, and badges survive it anyway.
7. **`context='life'` on chapter station rows.** The spec lists it as a known gap without saying to fix it. *Default:* fix it in Phase 1. The player passes the `?life=` key, and the server writes `context='life'` only when the key's line and station match the task. This keeps the pilot report's course/life split honest. Counting doesn't change.
8. **The `chapterStep` skill point** moves from "post beat pre" to "post questions answered". This is in the spec, and it will be noted in the Phase 1 report.

## Order of work

| Phase | Branch | Migration | Visible UI |
|---|---|---|---|
| 1 | `groups/phase-1` | 30 | only the 冷卻中 reset message |
| 2 | `groups/phase-2` | none | none (local script) |
| 3 | `groups/phase-3` | 31 | /groups, /join, the badge card |
| 4 | not started | | needs the pilot numbers and the owner's OK |

Each phase is stacked on the one before. Each gets its own PR, and none is merged.
