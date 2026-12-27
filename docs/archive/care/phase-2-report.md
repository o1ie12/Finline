# Care pilot, Phase 2 report: the session

Branch `care/session` (on top of `care/copy`), 27 December 2026. Spec: `docs/care-pilot.md` sections 4 to 6 and 8.

## What changed

- **Flag.** `CARE_PILOT` in `lib/flags.ts` from `NEXT_PUBLIC_CARE_PILOT=1`. Off: every `/s` and `/session/*` page is not found and every `/api/care/*` route answers 404.
- **Pages** in a new route group `app/(care)/` with no header, no footer and `noindex, nofollow`:
  - `/session/host`: needs a signed-in account (otherwise a 登入 link back to this page). Playlist 「第一次自己管錢」, audience 一般 / 自立準備, and an optional label kept only in the host's own browser (`localStorage`), never sent. Then the code, large, and the join address read from the browser's own host. No QR code.
  - `/s`: code, then nickname (1 to 8 characters, the site's name filter, hint 「不要用本名」), then the session. The player id stays in the tab (`sessionStorage`) and the step on the server, so a refresh lands on the same step; a device cookie (`fs_care_player`, 12 hours) brings a closed tab back; another device joins again with the same nickname and answers 「是我，繼續」.
  - `/session/[code]/view`: host only, refreshes every 10 seconds. Joined, finished, how many reached each step, percent right per question in each round, the mean right answers per round, and help taps per step. No nickname is sent to it. Under 5 players it shows counts only.
  - `/session/guide` and `docs/session-guide.md`: one A4 page, both from `lib/care/guide.ts`.
- **The session** (`components/care/CareSession.tsx`), each step full screen with `1 / 4` at the top:
  - 開始前: the 5 questions, no feedback, plus a 不知道 answer. They are pp-zhapian-4, pp-zhapian-2 (人頭帳戶), pp-baoxian-2, pp-zuwu-1, pp-xuedai-4, with care lines applied.
  - 詐騙: six cards, no clock: c2, c8, c4, c21, c7, c6 (three scams, three normal messages).
  - 薪資單: a first full-time job at the monthly minimum wage in force that day. Guess the take-home pay from three amounts, then see the slip. Every figure comes from `payslipFor()` (`lib/care/payslip.ts`).
  - 租約: four clauses; tap the one that breaks the rules (the 押金 clause, whose explanation cites the rule).
  - 第一個月: the prologue's months 0 and 1, from the same cards and numbers (`lib/care/firstMonth.ts`): allowance, phone plan, job offer, then the two months in words with the numbers.
  - 結束前: the same 5 questions, with the answer and its explanation after each.
  - 結果: 「你答對的題數：開始 N 題 → 結束 M 題」 and one sentence.
  - Between games, one sentence and 下一個. No scores, ranking or leaderboard between games.
- **Friendliness (4.5):** reading text 18px, nothing under 15px, buttons 56px tall and full width, the next action at the bottom, one sentence per screen where the game allows. 這是什麼意思？ on every game opens one sentence; each tap is counted by session and step only. Wrong answers are never shown in red, take no points, and show what would have happened. The pay slip is drawn large in the session (the shared document's 12px labels are under the floor). The session's own screens use no animation library.
- **Storage:** `lib/db.ts` gains the care session functions (dev store and Supabase). **`supabase/migration-38-care-sessions.sql` is written and NOT applied** (plus its down file): `care_sessions`, `care_players`, `care_help_taps`, RLS on, and `delete_old_care_sessions()` for the 120 days (added to the monthly list in `supabase/README.md`). Without it the pages say 「現在還不能開場次。」.
- **Tests:**
  - `tests/careSession.test.ts`: every care-session string is checked for parent words and the banned words; the care lines are the ones shown; the default lines are untouched; the games' numbers come from code; nickname and answer rules; averages hidden under 5; the guide fits 25 minutes; the flag, noindex, no links into the session, no QR, two text boxes only; the migration stores the 4.4 fields only; storage on the dev store, including that each stored row has exactly those fields.
  - `tests/e2e/care-e.mjs` at 375px: host, join, both rounds, four games, a refresh in game 2, the end, a rejoin on another device, and the 社工 view hiding averages with one player. Every screen is checked for parent words, banned words and text under 14px.
- `npm run check` passes (457 tests), and `check:names` reports 0.

## Screenshots (375px)

`docs/archive/care/phase-2/`: 01 host form, 02 code, 03 to 04 join, 05 first round, 06 to 08 scam game (message, help, feedback), 09 between, 10 to 11 pay slip, 12 to 13 lease, 14 to 17 first month, 18 between, 19 second round, 20 result, 21 nickname taken, 22 the 社工 view, 23 guide.

## Not done, and why

- **Migration-38 is not applied.** That is the spec's second hard stop. Oliver applies it by hand after reading it. Until then production says sessions are not available.
- **The flag is not set in Vercel.** Turning it on in Preview and Production is a live-site change. With it on, the session pages and the care lines inside sessions appear; default users see no change.
- **Time per session is not measured by a person.** The automated walk takes seconds. The 20 to 25 minute target has to be timed on the home's devices (section 10). The guide's minutes add up to 21.
- **The 2-second load on a mid-range Android on 4G was not measured.** The session's own code is light. The root layout still wraps every page in `MotionRoot` and `TourProvider`, so the motion library loads on `/s` too. Moving the care pages out of the root layout would touch every page, so I left it for the report.
- **No QR code to the bare join page.** The spec allows one; it needs a QR library, and reading out `網域/s` works.
- **Hosting needs any signed-in account,** not a teacher one: the site has no teacher role. Same as class mode.
- **Phase 3** waits for the 社工's list. **Phase 4** needs the real devices.

## For the read-aloud (new copy)

Besides the audit's care lines, the session has its own words in `lib/care/copy.ts`, the same for both audiences. They are the 這是什麼意思？ sentences, the between-games sentences, the end line and the buttons. The host and 社工 view labels are in `components/care/HostForm.tsx` and `SessionView.tsx`, and the guide is in `lib/care/guide.ts`. Ryan should read these too.

## Open questions

1. The audit's questions (phase-1 report): 生輔老師, 健保, the 法定代理人 source.
2. The end line 「之後真的會遇到。」: is that the right tone for this group, or should it say nothing?
3. Should the 社工 view's help-tap counts also be hidden under 5 players? They are per step, not per player, so they are shown now.
