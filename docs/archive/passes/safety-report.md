# Pass B report: safety and reliability

Branch `pass/safety`, 28 December 2026. Spec: `docs/care-pilot.md` section 11, plus three items Oliver added on the day: the onboarding test, the hosting allowlist, and a dry run of the restore runbook.

## Needs Oliver's OK before merge

1. **c1cbe83: hosting allowlist (auth change).** Only an account whose Google email is in `CARE_HOSTS` can open a care session. The check is in `lib/care/hosts.ts`, the host route and the host page. If the list is unset or empty, nobody can host. Code-only accounts have no email, so a host signs in with Google once. Before the device walk, set `CARE_HOSTS` in Vercel (Production and Preview) to Ryan's and your Google emails. Screenshot of the refusal screen at 375px: `safety/host-not-listed-375.png`.
2. **b4b410a: security headers (a live-site change).** The headers are enforced on every page: `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, and a small CSP (`frame-ancestors`, `object-src`, `base-uri`). The full content policy is sent as Report-Only, so it blocks nothing. Worth a look on the Preview deploy before merge.

## What changed

| Commit | What |
| --- | --- |
| db53d12 | **The 1 January break.** `securitiesTax` carried the bond-ETF stop in 證券交易稅條例 §2-1, which ends 2026-12-31 in the law as published. No game, lesson or page uses that stop: every rate in the app is §2's (stocks 0.3%, ETFs 0.1%). So the note now cites §2 only, with no end date, checked 2026-12-28. The extension is not claimed anywhere. See "The law" below. |
| b30e090 | **`tests/onboarding.test.ts`.** The test no longer types 15,452. `LEFT` is `netPay(32_000)` minus the essentials on the day the test runs, and the 做得到 limit test works from it. |
| c1cbe83 | The hosting allowlist (above). |
| 40d033b | **`docs/runbooks/restore.md`** and the drill `supabase/test/run-restore-drill.sh`. |
| 1a8dcc4 | **The two high findings of the security review** (F1, F2). |
| b4b410a | The security headers (above). |

The full review is in `docs/archive/passes/security-review.md`: 2 high (fixed), 3 medium, 6 low.

### The law (1 January break)

- The 全國法規資料庫 page for §2-1, read 2026-12-28, still says the stop ends 民國115年12月31日. Its last amendment is 114-01-02, and its data runs to 115-12-18.
- 財政部賦稅署 reported on 2026-12-22 that the Legislative Yuan passed, in third reading, an extension to 2036-12-31 for corporate bonds, financial bonds and passive bond ETFs. From 2027-01-01 it also covers active bond ETFs. The release says the ministry will promote the change after the President promulgates it. No promulgation was found as of 2026-12-28.
- Nothing in the app depends on either outcome, so nothing changes on 1 January whichever way it goes.

## Typed take-home figures (Oliver's ask)

I searched `lib`, `content`, `components` and `app` for every take-home figure the payroll code gives for common salaries (NT$27,470 to NT$45,000, 2026 and 2027 tables), and for any number next to 實發, 實領, 到手 or 入帳. **No typed take-home figure is in the app copy.** `components/lessons/Module19.tsx` computes 實發 with `net30k()`. The 齊薪線 and 職涯線 tasks use a ComputeRef.

Typed bill totals, which are not take-home pay but are still typed numbers:

| File | Line | Typed | Where it comes from |
| --- | --- | --- | --- |
| `content/lines/qixin.ts` | 106 | NT$15,199 | the sum of `BILLS` + `TRANSPORT.tpass`. `tests/onboarding.test.ts` pins `starterEssentials()` to 15,199, so a change in the constants fails the test, not silently. |
| `content/lines/zhiya.ts` | 230 | NT$21,099 | job A's bills in Taipei. Not pinned to the constants by any test (only by the care default snapshot). |
| `content/lines/zhiya.ts` | 238 | NT$13,699 | job B's bills living at home. Same as above. |

These belong to P1's files (`content/lines/*`), so I did not change them. The fix is to fill them from the constants as ComputeRefs, like 實發.

## Restore runbook and the dry run

`supabase/test/run-restore-drill.sh` sets up two throwaway Postgres clusters in `/tmp`, on their own ports. It never connects to Supabase. It ran clean:

- **Stand-in for production:** our schema, the courses, 40 students (10 linked to Google), task results and saves.
- **Backup:** the runbook's two dump files.
- **Restore:** into a fresh cluster with the Supabase roles and an empty auth schema.
- **Compare:** the same row counts on all 23 public tables and both auth tables; an identical public schema; RLS on everywhere; all 10 Google students still matched to their auth user; service_role grants kept.
- **migration-38:** up, old rows untouched; down, back to the backup exactly.

It ends `RESTORE_DRILL_OK`.

### What to back up before you apply migration-38

1. Run `select version();` in the SQL editor. If the server is 17, install `postgresql@17`; this Mac's `pg_dump` is 16 and refuses a newer server.
2. Save the row counts (runbook B2).
3. `pg_dump "$DB" -W -Fc --no-owner -n public -f finline-public-YYYYMMDD.dump`: our tables, structure and data.
4. `pg_dump "$DB" -W -Fc --no-owner --data-only -t auth.users -t auth.identities -f finline-auth-YYYYMMDD.dump`. Without it, a restored database would lose who signed in with Google: `students.google_uid` is the Supabase user id.
5. `pg_restore -l finline-public-*.dump | grep -c 'TABLE DATA public'` must equal your number of tables.
6. Copy both files to an encrypted disk. They hold students' names, schools and answers.

Migration-38 only adds three new tables and a function. Its down file is the first way back; the backup is for anything else. The drill could not test Supabase's real auth schema, `session_replication_role` as Supabase's non-superuser `postgres`, or the connection itself. Spec section 21's run on a throwaway Supabase project covers those.

## Tests

- **Before:** with the clock at 2027-01-02, 2 of 457 tests failed (`sourcesFresh`, `onboarding:45`).
- **Flakiness:** the full suite ran 3 times, and 461 of 461 passed each time. No flaky test was found, so none was changed.
- **After, at 2027-01-02:** 461 of 461 pass.
- **`npm run check`** passes: sim-contract ALL PASS, check-content 0 errors (94 warnings, as before), contrast 0 misses, design-static 0 problems. `check:names` has 0 hits.
- **End to end:** `tests/e2e/care-e.mjs` passes (`CARE_E2E_OK`). It now checks that an account not on `CARE_HOSTS` gets the refusal screen, and that the same account can host once its Google email is listed.
- **Not run:** `tests/e2e/teachers-e.mjs`, whose leaderboard assertion I extended so no participant may carry an `id`.

## Skipped, and why

- **The medium and low findings (F3 to F11):** the spec says to fix the high ones and list the rest. F3 (bare `fs_uid` ids) and F4 (care resume by nickname) are cookie and auth changes, and F4 is in P2's files. Each needs its own OK.
- **Enforcing the full content policy:** it waits until someone reads the console on Preview, `/life` included.
- **The typed bill totals:** P1's files.

## Open questions

1. Is `ACCESS_CODE_SECRET` set in Vercel production? If not, every Google session cookie is a bare student id (F3).
2. `components/lessons/Module5.tsx` says the 當沖 stock rate drops to 0.15% with no end date. Its code comment says the rate holds until 2027-12-31 (§2-2), but no source entry carries that date, so the freshness test will not catch it next December. This is Pass F's to log.
3. Should the class leaderboard require the host token? Removing the ids closes F2 without it. Requiring it would also stop anyone with the room id from seeing nicknames.
