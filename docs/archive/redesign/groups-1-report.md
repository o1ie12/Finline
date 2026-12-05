# 組隊 Phase 1: honest scoring and the ledger

Branch `groups/phase-1`, stacked on `groups/phase-0` (PR #16). Date 2026-12-05. The plan, and the owner decisions with the default I built with, are in `docs/plan-groups.md`.

**No new visible UI.** The one exception is the 冷卻中 message when a student tries a second reset within 7 days. Nothing reads the ledger in the app yet.

## Migrations to run, in order

1. **`supabase/migration-30-score-ledger.sql`** (down: `-down.sql`). Tested up, down, and up twice by `supabase/test/run-redesign-migrations.sh` (21..30, ALL PASS).
2. No other migration. Migrations 27, 28 and 29 must already be applied; 29 is, per you.

**What migration 30 does**
- **`task_results`:**
  - Rows that share an attempt number are renumbered by time. Only those groups change.
  - Then a unique index on (student_id, task_set_id, attempt).
  - Three new columns: `passed`, `clean_first_try`, `elapsed_ms`. All are null on old rows.
- **`task_first_answers`:** the first answer to each scored step of a student's first attempt at a station.
- **`score_events`:**
  - Columns: kind, ref, earned_at, week_start (the Taipei Monday, checked), day (the Taipei date), counts.
  - A partial unique index on (student_id, kind, ref), not covering resets.
  - An index on (week_start, student_id).
- **`student_badges`:** primary key (student_id, badge_id).
- **Two functions:**
  - `ledger_station_clear` takes a per-student lock, so two submits at once can't both be the 3rd of the day.
  - `ledger_badge` writes the event and the badge once.
  - Only the service role may call them.
- RLS is on for every new table, with no policies. Every foreign key cascades with the student.
- **Badge backfill:** milestones already reached in solo saves become 徽章 and events, dated with the save's last update. Team saves and `firstPay` are excluded. No station clear is backfilled.

**Check it's applied:**
```sql
select count(*) = 3 as migration_30_tables
from information_schema.tables
where table_schema = 'public' and table_name in ('task_first_answers', 'score_events', 'student_badges');
```

**Without it, nothing breaks:**
- Submits store rows without the new columns.
- Checks store nothing.
- Clears and 徽章 aren't recorded; each failure logs `[ledger] … failed`.
- Resets have no cooldown, with a warning in the log.

## What changed

### 1a. The holes
- **Two tabs.** `checkStep` (`lib/tasks/check.ts`) keeps the first answer before it returns the key, on a signed-in student's first attempt at a station. A second check of the same step changes nothing.
- **Clean first try** (`lib/ledger/rules.ts` `cleanFirstTry`): every scored step's first recorded answer was right, at full credit. A step never checked uses the submitted answer.
- **One row per attempt.**
  - The unique index above.
  - `insertTaskResult` retries a unique violation with the next number and returns the row.
  - `submitTask` judges the clear on the stored attempt, so of two simultaneous submits only the one stored as attempt 1 can count.
- **Guests never create events.** Either `guest: true` from any client, including GuestSync after sign-up, or not signed in. A guest claim is also never marked clean.
- **`total === 0` never counts.** `scoreTask` still passes it, so the station is still done.
- **`chapterStep`:** the skill point is now for answering the post questions on a chapter's last part, not for beating the pre score (`lib/lifeGame/lifeServer.ts`). **Students who answer the post questions now always get the point**; before, only those who improved did.

### 1b. The ledger
Migration 30, above. Its rules live in one pure file, `lib/ledger/rules.ts`, and the writes in `lib/ledger/server.ts`.

### 1c. Writes
- **Station clear.** It is recorded only when every rule in `clearRefusal` holds:
  - signed in and not a guest claim
  - `placement === "station"` and a station id
  - `total > 0` and passed
  - attempt 1 and clean
  - `elapsed_ms ≥ 20 s × scored steps`

  The ref is `station:<n>`, so content versions can't be cleared twice. It is written after the response (`after()`), like the other follow-up writes.
- **Time on the station.**
  - The station page mints a signed "opened at" token (HMAC of student, task and time) for signed-in students.
  - The player sends it back with the submit, and the server works out `elapsed_ms`.
  - A missing, foreign, forged or future token gives null, which never counts.
  - A retry re-renders the page, so the next attempt gets a fresh token.
  - Secret: `SCORE_TOKEN_SECRET`, else the service-role key.
- **人生's chapter stations** count the same way. They are the course's own station page and `/api/task`. The `?life=` key now reaches `/api/task`, and a matching key stores the row with `context='life'` (decision 7 in the plan).
- **Practice replays and 加碼任務 never count:** a replay is attempt 2 or later, and 加碼任務 is `library`.
- **Daily cap:** 3 counted clears per Taipei day. A 4th and later are stored with `counts=false`.
- **Milestones → 徽章.**
  - `persist()` in `lib/lifeGame/server.ts` diffs the stored save's milestones against the new state's, after the write succeeds. Every solo-life save goes through it: `loadLife`, `lifeAction`, `chapterStep`, `/api/life-game/action`.
  - Team saves never earn one.
  - `story.ts` is untouched.
  - 錢途全通 is checked after a line completion is written: `recordCompletionIfDone` and `chapterStep`.
- **Reset.** One per 7 days.
  - The route answers 429 with 「冷卻中：12 月 12 日之後才能再重新開始。」, which the settings row shows.
  - A reset writes a `reset` event.
  - Badges and events are never deleted, and the unique key stops a new life from earning a badge again.
- **A ledger failure never breaks a submit, turn or reset.** Every write goes through `bestEffort`, which logs and goes on.

### 1d. v1 徽章

| 徽章 | id | From | Rarity |
|---|---|---|---|
| 不上鉤 | scamRefused | `scamRefused` | common |
| 開始定期定額 | dca | `dca` | common |
| 三個月的底氣 | ef3 | `ef3` | uncommon |
| 零卡債 | debtFree | `debtFree` | uncommon |
| 高中篇畢業 | chapterAll | `chapterAll` | uncommon |
| 錢途全通 | allLines | all 12 lines in `line_completions` | legendary |

`firstPay` stays a story moment; `saverYear` is dropped.

## Tests

**`tests/scoreLedger.test.ts`, 20 tests:**
- the constants
- every refusal: guest, GuestSync, `total` 0, second try, fail, 加碼任務 and terminal, too fast, no token
- two tabs
- Taipei midnight and the Sunday-to-Monday boundary, across a month and a year
- the token: wrong student, wrong task, wrong secret, a reused signature, the future, garbage
- the six 徽章
- the save diff: one per new milestone; none for firstPay, repeats, losses or `saverYear`
- 錢途全通
- the cooldown and its date
- ledger-failure tolerance
- source checks: the check keeps the answer before the key; submit's guest and stored-attempt rules; the `chapterStep` change; every `updateLifeSave` call is in an allowed file; `story.ts` stays pure

**`supabase/test/run-redesign-migrations.sh`, on a throwaway Postgres:**
- duplicate attempts renumbered in time order; non-duplicates untouched
- a second row with the same attempt rejected; `elapsed_ms ≥ 0`
- only the first answer kept
- clears 1–3 count and the 4th doesn't
- a repeat clear writes nothing; a new Taipei day counts again
- `week_start` must be a Monday
- **12 parallel clears for one student: 12 recorded, exactly 3 count**
- a 徽章 once, with one event
- resets not unique
- the backfill takes solo saves only, without `firstPay` and team saves, skips a bad shape, runs twice without duplicates, and dates in Taipei (Sunday 16:30 UTC is Monday's week)
- no grant, no call
- cascades

**Integration on the dev store** (a script run once, not committed), through `checkStep`, `submitTask`, `persist` and `resetSolo`:
- a wrong answer at check, then all right at submit: not clean
- too fast: no event
- guest claim: not clean, no event
- 4 clean clears: true, true, true, false
- attempt 2: no event
- a forged token: `elapsed_ms` null, no event
- `persist` with `firstPay` and `ef3`: only `ef3`; then `dca` added
- reset, then a second reset: cooldown until a week later
- a new life reaching `ef3`: no second event

## Checks

- `npm run check`: 294 pass, 0 fail; check-content 0 errors.
- `npx tsc --noEmit`: clean.
- `npx eslint .`: 0 problems.
- `npm run build`: passes.
- `npm run check:names`: 0 hits.
- `supabase/test/run-redesign-migrations.sh`: ALL PASS (21..30).

## Unsure

- **Clean means full credit on every step**, which is strict for sort and rate steps (plan decision 3).
- **The open first module of each line can still be checked logged out**, and that leaks the key (plan decision 1).
- **If the first-answer insert fails** (the database hiccups) for a step, that step falls back to the submitted answer. A student who checked it in another tab could then get a clean clear. It needs a database failure at that exact moment; I didn't add more storage for it.
- **The badge backfill dates each badge with the save's last update**, not when it was reached. The save doesn't record that.
- **The cooldown fails open** when the ledger can't be read (plan decision 6).

## Test it in 5 minutes

**Locally, on the dev store:**
1. `USE_DEV_STORE=1 NEXT_PUBLIC_LIFE_MAIN=1 npx next dev`, then sign up.
2. Open any station, wait 20 s per question, answer every question right first time, and submit. `.devstore.json` → `score_events` gets `station:<n>` with `counts: true`.
3. Do the same on a second station, but answer one question wrong first, then right. Its `task_results` row has `clean_first_try: false` and no event.
4. Settings → 重新開始人生模擬, twice. The second time shows 冷卻中 with a date.

**On Supabase after applying migration 30:**
```sql
select kind, ref, day, week_start, counts from score_events order by earned_at desc limit 20;
select badge_id, count(*) from student_badges group by 1;
```
