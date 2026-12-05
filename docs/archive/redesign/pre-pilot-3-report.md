# Pre-pilot Phase 3: security

Branch `fix/pre-pilot-3`, stacked on `fix/pre-pilot-2`. Date 2026-12-05.

## What you need to do before merging

1. **Apply `supabase/migration-29-rate-limits.sql`** in the Supabase SQL editor (production). It adds one table and one function and touches no existing row. Until it is applied, the new limits are **off**. The code then lets every request through and logs `[rate-limit] counters unavailable (is migration-29 applied?)` once per server.
   - To check it is applied:
     ```sql
     select to_regclass('public.rate_limit_hits') as table_ok,
            (select count(*) from pg_proc where proname = 'rate_limit_hit') as function_ok;
     -- expect: rate_limit_hits | 1
     ```
2. **Optional env vars** (Vercel → Settings → Environment Variables). Nothing is required.
   - `COACH_DAILY_CAP`: the site-wide number of AI coach calls per Taiwan day. Default 500.
   - `RATE_LIMIT_SECRET`: the HMAC key for the counter keys. Default is the service-role key, which every server already has.
3. **No new service or account.**

## 1. Rate limits on access codes

**The choice: a Supabase table, not Upstash.** The project already runs on Supabase. A table needs no new account, no new secret and no second vendor holding data about minors' traffic, and the counts sit beside the data they protect. The class-join limit (migration 27) already works this way. The cost is one small indexed query per limited request, which is nothing at pilot scale. Upstash would be faster under heavy load but adds a vendor and two env vars for no gain here.

**How it works.**
- `migration-29` adds `rate_limit_hits (key, window_start, hits)` and `rate_limit_hit(key, window_start)`. The function adds one and returns the new count in a single `insert … on conflict do update`. That makes it atomic: 20 parallel calls on one key count 20 (tested).
- Windows are fixed: 15 minutes, an hour, or a Taiwan day. Rows older than two days are swept by roughly one call in fifty.
- A key is the limit's name plus an HMAC of what it counts. **No address, code or student id is stored.**
- RLS is on with no policies, like every other table. `execute` on the function is revoked from `public`, and only `service_role` gets it.
- `lib/rateLimit.ts` wraps it. `lib/rateLimitCore.ts` holds the pure part (limits, windows, keys) so tests can import it.
- **Local dev (dev store, no Supabase):** limits count in that process's memory and log `[rate-limit] no Supabase counters (dev store): limits count in this process only` once. Production never counts in memory.

**The limits.**

| What | Where | Limit | Then |
|---|---|---|---|
| Wrong access codes per network address | POST `/api/session`, link-by-code, and the `fs_access_code` cookie | 30 per 15 min | 429 with 「試太多次了，請 15 分鐘後再試。」 and `Retry-After`. No code is looked up until the window ends. |
| Wrong tries on one code | link-by-code | 10 per 15 min | 429 |
| Wrong class codes | `/api/class/join`, `/api/class/life/join` | 10 per device, 50 per address, per 10 min | Already there (migration 27, unchanged) |

- **Why 30 per address, not the spec's example of 10:** a class signs in from one school address. Ten typos across a room of 30 would lock the whole class out for 15 minutes. The class-join limit allows 50 for the same reason.
  - 30 per 15 min is under 3,000 guesses a day per address, against 887 million possible codes. With today's 38 students, one address would need about 7,800 days for an even chance at one hit.
  - Change `LOGIN_FAILS_PER_IP` in `lib/rateLimitCore.ts` to tighten it.
- **The cookie counts too.** `getCurrentStudent()` used to look up whatever `fs_access_code` held, so a made-up cookie was a free guess on every page. Now:
  - A miss counts against the address.
  - An address over the limit is treated as signed out until the window ends, even when its guess is right.
  - This runs once per request (React `cache`).
  - GET `/api/session` clears a cookie whose code matches no one, so a stale cookie isn't counted page after page.
  - A real code refused only because its address is over the limit keeps its cookie.
- **"Per code" on `/api/session` adds nothing.** A wrong code there is one that doesn't exist, so counting tries per code can't slow anyone down. Per-code counting is on link-by-code, where a code can exist and still be refused (linked to another Google account).

## 2. Access codes stored hashed: plan only (not done)

**Why not in this phase.** The raw code is more than a stored column:
- It **is** the session. The `fs_access_code` cookie holds the raw code for a year on every signed-in student's device.
- It is shown back on 設定 and the map page (`AccessCodeReveal`).
- Class reports and the dev store read it.

Hashing the column without changing the cookie would break every signed-in student. Changing the cookie means a session-token design, and that should not ship the same week as a pilot with 38 real students' logins on the line. The spec allows the rate limit alone in that case, and the rate limit is done.

**What was done from this item:** the code is no longer in any API response except signup.
- GET and POST `/api/session` now return `{ name }` only. No client read the code from them; the header reads `name` only. So a script on the page can no longer read the code the httpOnly cookie hides.
- Signup still returns it, because that is creation.
- 設定 and the map page still render it on the server, behind the reveal button. Those are the deliberate reveal pages.

**The plan, about 2 days with testing.**
1. **Migration 30 (additive):** `students.access_code_hash text unique null`. Then a backfill: `update students set access_code_hash = encode(hmac(access_code, :secret, 'sha256'), 'hex')`. This needs `pgcrypto`, or a one-off script that runs the same HMAC as the app.
2. **`ACCESS_CODE_SECRET`** env var (new, 32 random bytes). It must never change once set, so keep it in a password manager as well as Vercel.
3. **Login looks up by hash.** `getStudentByCode(code)` reads `access_code_hash = hmac(code)`. If nothing is found, it falls back to plain `access_code = code` and writes the hash on that row. This keeps any student the backfill missed working.
4. **The cookie becomes a signed session token** (`student_id.expiry.hmac`), not the code. Old raw-code cookies are accepted once and swapped for the token, in a route handler.
   - The same change also fixes the unsigned `fs_uid` cookie (audit item 2 below). Both become one signed token.
5. **Reveal:** 設定 can't show a hashed code. Offer 「重新產生代碼」 instead: it makes a new code, shows it once and stores only its hash. Teachers' class lists never needed the code.
6. **Migration 31, weeks later:** after every active cookie has been swapped and the backfill is verified (`select count(*) from students where access_code_hash is null` = 0), set `access_code = null` and drop the column. Down files restore the column but not the values, so take a backup first.
7. **Tests:**
   - An old raw cookie still signs in once and is swapped.
   - A wrong code costs the same as before (rate limit).
   - No API response carries a code or a hash.
   - Extend `run-redesign-migrations.sh` with the backfill.

## 3. AI coach limits

`/api/coach` used to call the model every time the panel opened: every reload, every visit. Nothing read the saved reply (`getLatestCoachMessage` had no callers). Now:

- **A saved reply comes back first.** If the run already has a coach message, the route returns it and calls nothing.
  - Whether a saved reply came from a model isn't stored, so it comes back as `stub: true`. The panel then shows no 「AI 生成」 badge, which under-claims, as the panel's own comment asks.
- **Only a model's reply is saved.** The deterministic reply is free to rebuild, and saving it would stop a run from ever getting the model later.
- **Caps, counted only when a paid call is about to happen:**
  - 20 per student per Taiwan day (`COACH_PER_STUDENT`).
  - `COACH_DAILY_CAP` (default 500) site-wide.
  - Lines whose coach is deterministic count nothing.
- **Over a cap, the student gets the deterministic coach text, not an error.** That is the dev stub for 起薪線 and `lineStub` for the others, the same text shown when no key is set.
- **The count per day:**
  - Every model call logs `[coach] 2026-12-05 (Taiwan): model calls today 37/500; this student 2/20` (Vercel logs).
  - The site-wide count is also a row per day in `rate_limit_hits`; rows are kept two days:
    ```sql
    select window_start at time zone 'Asia/Taipei' as taiwan_day, hits
    from rate_limit_hits where key like 'coach-all:%' order by window_start desc;
    ```

## 4. Signup spam

- `/api/signup` allows 5 accounts per network address per hour.
- The count happens before the account is made, in one atomic step, so parallel requests can't all slip under.
- Over the limit, the student gets a 429 with 「這個網路這一小時已經建立太多帳號了，請稍後再試，或先用訪客身分開始你的人生。」.
- Guests still play 人生's first chapter with no account (`/life/start`), so nobody is locked out of the game.
- **A whole class signing up at once from one school address will hit this** (5 per hour). The class path is class mode, which needs no account, or 人生 as a guest. If teachers ask students to make accounts in class, raise `SIGNUPS_PER_IP.max` before that lesson. This is the main trade-off of this phase. Your call.
- Google sign-up (`/api/auth/google/create`) isn't limited: each account needs its own Google identity.

## 5. Audit (report only; nothing below was changed unless it says so)

**How the server reaches data.** Every route goes through the service-role client (`lib/db.ts`), which bypasses RLS.
- RLS is on for every table with **no policies**. The anon key can read or write nothing, so RLS is a backstop.
- All authorization lives in the route code. The anon key is used only for the Google OAuth handshake.
- There is no middleware.

**RLS.** Every table students write to has RLS on:
- students, module_progress, simulation_runs, coach_messages, line_tests
- class_rooms, class_participants, sim_portfolios
- life_game_saves, daily_activity, task_results
- line_completions (since migration 26; migration 20 created it without RLS)
- class_join_attempts and, new, rate_limit_hits

There are no `create policy` or `grant` statements anywhere in `supabase/`. One thing to watch: **`migration-26-down` turns RLS off on line_completions.** Never run it on production.

**Per route.** Of the 43 routes, 28 use `getCurrentStudent()` and act only on that student's rows. The ones that pick data from input:

| Route | Check | Risk |
|---|---|---|
| POST `/api/session` | the code is the login | **was High** (unlimited brute force), **fixed here** |
| POST `/api/auth/google/link-by-code` | code in the body; refuses a code already linked to another Google account | **was High** (a guessed code permanently binds the attacker's Google to the account; 404 vs 409 tells if a code exists), **fixed here** (limited per address and per code) |
| POST `/api/coach` | `run.student_id !== student.id` → 403 | **was Medium** (unlimited paid calls), **fixed here** |
| POST `/api/signup` | none needed | **was Medium** (unlimited accounts), **fixed here** |
| GET `/api/class/leaderboard`, `/api/class/life/leaderboard` | none: any room_id | Low. Returns nicknames, scores and team stats; room_id is a UUID only people with the room code see |
| POST `/api/class/start` | host_token | Low. Returns the full room row, including `host_student_id` |
| POST `/api/class/submit`, `/api/progress` | participant cookie / session | Low. The score comes from the browser and isn't checked |
| `/api/class/create`, `/api/class/life/create` | any student | Low. "Teacher" is any account; 3 open rooms each |
| `/api/task/check` | optional session | Low. Returns the answer key per step (by design, for feedback) |
| everything else | `getCurrentStudent()`, own rows only | None found |

**Other findings, by severity.**

1. **Medium, fix next: `fs_uid` is an unsigned student UUID.** Google sign-in sets `fs_uid = <student id>`, and `getCurrentStudent()` trusts it as is (`lib/session.ts`). Anyone who learns a student's UUID can sign in as them, with no expiry and no way to revoke it.
   - UUIDs aren't guessable. But they reach the browser (a student's own `student_id` in the line-test and sim-portfolio responses; `host_student_id` from class/start) and sit in logs.
   - Fix: sign the cookie (the token in plan step 4 above), or at least HMAC it with a server secret, as the pending-Google cookie already is.
2. **Low–Medium: codes never change.** There is no rotate or revoke, and sign-out only clears that device's cookie. A leaked code is a permanent login. Hashing step 5 (重新產生代碼) fixes this.
3. **Low–Medium: Google sign-in accepts any domain** when `ALLOWED_GOOGLE_DOMAIN` is unset. Check whether production sets it.
4. **Low: the service-role key is reused** as an HMAC key: the pending-Google cookie, the class IP salt, and (by default) the new limit keys. Rotating it would sign everyone out of a pending Google flow and reset the counters, nothing worse. Set `RATE_LIMIT_SECRET` and `CLASS_RATE_SALT` to make them independent.
5. **Low: cookie flags.** `httpOnly`, `SameSite=Lax`, `secure` in production, one-year life. DELETE `/api/session` doesn't clear `fs_mode` (it holds no data).
6. **Low: no security headers** (CSP, frame-ancestors). `next.config.ts` sets Cache-Control only.
7. **Low: CSRF.** SameSite=Lax covers cross-site POSTs. A few GETs create a row on first visit (`/api/life`, `/api/life-game`, `/api/class/life/state`); the impact is a save being made.
8. **None found:**
   - no secrets in the client bundle (`lib/db.ts` and `lib/coach.ts` are `server-only`; `NEXT_PUBLIC_*` vars are flags and URLs)
   - no dev or preview route reachable in production (they `notFound()`)
   - the dev store is refused in production

**Also checked:** whether migrations 27 and 28 are applied in production matters. Without 27, the class-code limit counts per server instance only and the 3-room host limit isn't enforced. Phase 4's report has the query for 28; for 27: `select to_regclass('public.class_join_attempts');`.

**Also fixed in passing:** `migration-28-life-context-down.sql` failed on a second down run (it altered `task_results` after migration 24's down had dropped it). It now says `alter table if exists`. The migration test covered 28 in its list but had no checks for it; it now has them.

## Checks

- `supabase/test/run-redesign-migrations.sh`: ALL PASS, now covering 21 to 29. New checks:
  - table, primary key, RLS with no policies, and the function, for migration 29
  - 1, 2, 3 in one window; a new window restarts at 1
  - 20 parallel sessions count exactly 20
  - old windows are swept
  - a role with no grant cannot call the function
  - migration 28's columns and checks, and that both are gone after down
- `npm run check`: 273 pass, 0 fail; check-content 0 errors.
- `npx tsc --noEmit`: clean.
- `npx eslint .`: the same 5 errors and 10 warnings as before, none new.
- `npm run build`: passes.
- `npm run check:names`: 0 hits.
- `tests/rateLimit.test.ts` (9 tests):
  - limits, windows (Taiwan midnight), keys hold no raw value, the client address
  - `COACH_DAILY_CAP`
  - every code-taking route goes through a limit
  - no code in `/api/session`
  - the coach reads the saved reply and counts both caps

## Test in 5 minutes (after applying migration 29)

1. Logged out, on `/signup`, enter a wrong code 31 times from one network: the 31st says 「試太多次了，請 15 分鐘後再試。」. A right code is also refused until the quarter hour ends.
2. Make 6 accounts from one network within an hour: the 6th is refused with the guest hint.
3. Open a 存錢線 or 投資線 result twice: the second time the coach answers at once, and Vercel logs show one `[coach]` line, not two.
4. Run `select * from rate_limit_hits;` in Supabase: the keys are `login-ip:<hex>` and similar, with no addresses or codes.
