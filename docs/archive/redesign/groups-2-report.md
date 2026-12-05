# 組隊 Phase 2: the pilot report

Branch `groups/phase-2`, stacked on `groups/phase-1` (PR #17). Date 2026-12-05. It's a local script with no admin page; nothing is deployed and the app doesn't change.

## Migrations to run

None. It reads what migration 30 writes (Phase 1). `--group` and the `via` column need migration 31 (Phase 3). Until then `via` stays empty, and `--group` stops with "is migration 31 applied?".

## How to run it

```bash
npm run pilot:report -- --cohorts cohorts.csv --from 2027-01-04 --to 2027-02-07
npm run pilot:report -- --cohorts cohorts.csv --from 2027-01-04 --to 2027-02-07 --group KPX-482
```

- **`cohorts.csv`** is `student_id,cohort`, one line per student. A header line, blank lines and `#` notes are fine. A line that isn't a UUID plus a cohort is refused, and so is a student in two cohorts.
- **Credentials:** `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, from the environment or `.env.local`.
- **Output:** three files in `pilot-reports/`, which is git-ignored:
  - `students-<from>_<to>.csv`: one row per student per week, plus `all` for the whole period
  - `cohorts-<from>_<to>.csv`: one row per cohort per week, plus `all`
  - `summary-<from>_<to>.md`: the cohort table, also printed
- **Delete them afterwards.** It ends by reminding you: `rm -r pilot-reports`.

## What it never reads

- **It never reads the `students` table:** no name, school, grade, access code, Google id or profile. Rows are keyed by student id, and the cohort comes from your CSV.
- **Every query names its columns** (`COLUMNS` in `scripts/pilot-report.ts`). There is no `select *`.
- A test fails if a personal field or the `students` table ever appears.

| Table | Columns |
|---|---|
| `daily_activity` | student_id, day |
| `score_events` | student_id, kind, week_start, counts (no resets) |
| `line_tests` | student_id, line_slug, phase, score, total, bank_version, context, created_at |
| `task_results` | student_id, total, elapsed_ms, created_at (rows with `elapsed_ms` only) |
| `task_first_answers` | student_id, correct, answered_at |
| `group_members` | student_id, joined_via |
| `groups` | id (to find `--group` by code) |

## The columns, and how each is worked out

All math is in `lib/pilot/report.ts`, which is pure and tested. Weeks are Asia/Taipei Mondays, the same as the ledger.

| Column | How |
|---|---|
| `active_days` | Distinct days in `daily_activity` that week (a finished turn, a 人生 month, a station done) |
| `came_back_7d` | Active this week, and active again within 7 days after this week's last active day (that can be next week). Empty when not active, and for `all`. |
| `clears_counted`, `clears_total` | `score_events` station clears with that `week_start`; counted = `counts` |
| `badges` | 徽章 earned that week (milestone events) |
| `gain_course_pp`, `gain_course_n`, `gain_life_pp`, `gain_life_n` | Learning gain, separately for `course` and `life`. A pair is the same student, line, `bank_version` and context: the first pre, and the first post after it. Gain = post share − pre share, in percentage points, averaged, and n is shown. It is counted in the week of the post. A pre from before the period still pairs. 練習 and rows with total 0 are left out. |
| `median_ms_per_step` | The median of `elapsed_ms / total` over the week's attempts that have a time (Phase 1 on) |
| `first_try_wrong_rate`, `first_answers_n` | The share of first answers at check that were wrong, and how many there were |
| `via` | How the student joined their group (`line`, `ig`, `copy`); empty before Phase 3 |

In the cohort file:
- **Pairs and steps are pooled across the cohort**, not averaged twice.
- `came_back_rate` is the share of the week's active students who came back.

**Nothing here rewards improvement.** The pre/post numbers are only in this private report, as the spec says.

## Tests

**`tests/pilotReport.test.ts`, 10 tests:**
- parsing the cohorts and the arguments
- Taipei Mondays and dates
- came-back: no activity, same week only, exactly 7 days, 8 days, Sunday to Monday
- median
- gain pairs: matched only, first post after the first pre, a later post ignored, another bank or 練習 left out, a post before the pre, total 0, a missing context read as course, a loss kept as a loss
- the per-student and per-cohort tables on a three-student fixture, every column checked
- CSV quoting
- no personal field, no `students` table, the delete reminder, and `pilot-reports/` git-ignored

## Checks

- `npm run check`: 304 pass, 0 fail; check-content 0 errors.
- `npx tsc --noEmit`: clean. `npx eslint .`: 0 problems. `npm run build`: passes. `npm run check:names`: 0 hits.
- **Not run against a database.** Real-database runs are only on your say. I ran the script's two refusal paths: no arguments, and no credentials.

## Unsure

- **"Came back within 7 days"** is my reading: active again within 7 days of the week's last active day. Another reading is "active in the next week". Say if you want that instead.
- **The gain uses the first post after the first pre.** A student who retakes the post gets their first try, which is the honest one.
- **`daily_activity` counts the days a student did something that moved them forward**, not every visit. Opening the app without playing isn't a day.

## Test it in 5 minutes

1. `npx tsx --test tests/pilotReport.test.ts`: 10 pass.
2. With the pilot's credentials in `.env.local`, make a `cohorts.csv` with two or three real student ids and run it for last week. Open `pilot-reports/summary-….md`.
3. `rm -r pilot-reports`.
