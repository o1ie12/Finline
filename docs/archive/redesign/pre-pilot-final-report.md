# Pre-pilot build: final report (Phases 1 to 4)

2026-12-05. There are four stacked PRs, none merged. Merge them in order; each one's base is the one before it.

| Phase | PR | Branch | Report |
|---|---|---|---|
| 1. The landing sells 人生 | #12 | `fix/pre-pilot` | `pre-pilot-1-report.md` |
| 2. One correct pay slip | #13 | `fix/pre-pilot-2` | `pre-pilot-2-report.md` |
| 3. Security | #14 | `fix/pre-pilot-3` | `pre-pilot-3-report.md` |
| 4. Cleanup | #15 | `fix/pre-pilot-4` | `pre-pilot-4-report.md` |

## What changed

1. **Landing.**
   - The hero is now 「從 16 歲開始，過一次你的人生」, with one button, 開始你的人生, that goes straight into 人生 as a guest. The note under it reads 免費 · 不用註冊就能玩第一章.
   - The preview shows the real room, the character, a 薪水入帳 notice and the part-time pay slip.
   - The course catalogue is one quiet link.
   - The departure board was removed.
2. **Pay slip.**
   - One `payslipFor()` backed by the official 2026 tables: 勞保 (with the part-time and below-minimum brackets), 健保, and 勞退 (62 levels).
   - The game, lessons, task answers, tax sim, documents and coach all use it.
   - Two old errors are fixed: deductions computed on the salary instead of the bracket, and 勞保 rounded as one rate. Every changed number is listed in the Phase 2 report.
3. **Security.**
   - Wrong access codes are limited per network address on the code form, the code cookie and link-by-code; link-by-code is also limited per code. Signups are limited per address. All of this is counted in Supabase (migration 29), not in memory.
   - The AI coach returns its saved reply first. It has a per-student and a site-wide daily cap, and over a cap it serves the deterministic text.
   - `/api/session` no longer returns the code.
   - An audit covers all 43 routes and RLS on every table.
4. **Cleanup.**
   - ESLint is at 0 problems.
   - The character is credited as "Interactive character" (CC BY 4.0, with the list of changes).
   - The report lists remote branches and explains migration 28.

## Needs you

1. **Apply `supabase/migration-29-rate-limits.sql` in Supabase before merging #14.** Until it is applied, the new limits are off (the code logs a warning). The check query is in the Phase 3 report.
2. **Check that migrations 27 and 28 are applied in production.** The queries are in the Phase 3 and Phase 4 reports. Without 27, the class-code limit counts per server. Without 28, 練習 runs count as course results.
3. **Signups are limited to 5 per school address per hour.** If a teacher has a whole class make accounts in one lesson, raise `SIGNUPS_PER_IP` first. Class mode and the 人生 guest path need no account.
4. **Doubts from Phase 2:**
   - 小明's 健保 is on the level-1 floor; I didn't find 健保署's page confirming this for part-timers.
   - The 2027 tables are published but not used.
5. **Two remote branches hold work that isn't in main:** `life/phase-0` (plan docs) and `feature/dashboard-ab-test`. I deleted nothing.

## Left undone

- **Access codes are not stored hashed.** The cookie holds the raw code, so hashing safely needs a session-token change. The full plan is in the Phase 3 report (about 2 days). Only the part that was safe now is done: the code is no longer in API responses.
- The site-wide defaults in `app/layout.tsx` and the footer still describe the site as a 理財課 (Phase 1 doubt). The design freeze kept them.
- The tour's go-back-to-step-1 change (Phase 4) passed lint, types and build, but wasn't tried in a browser.

## Fix next, in order

1. **Sign the `fs_uid` cookie** (Medium). It is a bare student UUID: anyone who learns one can sign in as that student, for good. Do it as the signed session token in the hashing plan, which fixes both.
2. **Hash the access codes** (the plan in the Phase 3 report) and add 重新產生代碼, so a leaked code can be revoked.
3. **Set `ALLOWED_GOOGLE_DOMAIN`** if the pilot is limited to particular schools' Google accounts.
4. **Give the HMACs their own secrets** (`RATE_LIMIT_SECRET`, `CLASS_RATE_SALT`) instead of the service-role key.
5. **Add security headers** (`frame-ancestors`, a basic CSP) in `next.config.ts`.
6. **Low:** the class leaderboards have no access check beyond the room id; scores from `/progress` and `/class/submit` aren't checked on the server.
