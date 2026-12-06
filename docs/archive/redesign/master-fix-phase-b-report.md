# Master fix spec, Phase B: the first 60 seconds are the life (report)

Branch `fix/phase-b`, stacked on `fix/phase-a` (PR #21). It starts from the parked guest work (`753e96e`, cherry-picked as `e465db4`) and finishes it. Written 2026-12-06.

## Read this first

1. **No migration.** A guest's life lives only in the `fs_guest_life` cookie as a list of choices. The database sees nothing until sign-up.
2. **A bug found while taking the screenshots, now fixed.** When a student taps 開始上課 after sign-up, Next's client router asks the claim route twice (it fetches the redirect, then loads it). The second request found the account already holding the life and showed the D8 note to a student whose life *had* been carried. The claim is now idempotent: if the account's story is what this guest list replays to, the claim counts as done and no note shows. There is a test for it.
3. Merge #21 first. This PR's diff against `main` includes Phase A until then.

## What changed

### B1, B2, B7: a guest plays the life first
- 開始你的人生 → character → school → month 0 on the 人生 screen. Month 0 plays straight away: 零用錢, the save-first choice, the `phonePlan` card, the result and the month summary. Then month 1 (`partTimeOffer`).
- `/life` for a guest with a started life shows that life. `/life/start` sends them back to it.
- D3: once month 0 opens the first chapter, its message on the in-game phone says 「存下這個人生之後開始。」 and links to sign-up (`lib/lifeGame/lifeView.ts`).

### B3: guest storage
- `lib/lifeGame/guest.ts`: the cookie holds `{ v, avatar, actions }`, capped at the end of month 1 (`GUEST_LAST_MONTH = 1`, `GUEST_MAX_ACTIONS = 16`). `replayGuest` rebuilds the story from the list with the engine on every request. A hand-edited list fails at the first refused action.
- `POST /api/life/guest` takes one action, replays the list plus that action, and writes the new cookie. Nothing is written to the database.

### B4: the sign-up ask
- After month 1's summary, the home shows 「存下這個人生，下次接著過」, linking to `/signup?next=/life`. 先不要 keeps the guest on this device, up to the cap.

### B5: carry-over on the first signed-in load
- `/life` and `/life/start` send a signed-in student with a guest cookie to `GET /api/life/guest/claim`. The claim replays the list on the server from the account's own fresh story and seed, then persists once with `{ badges: false }`. It sets the character if the account has none, sets `onboardedVersion`, and clears the cookie in every case.
- If any action is refused, the whole list is refused. The account starts at month 0 with the guest's character and school (`claimGuestLife` replays only the `onboard` step).
- The browser never sends a life state. The only thing read is the cookie's list of choices.
- The old client-side carry-over in `LifeStart` (the `claim` prop and its fetch) is gone. The older guest station path for 課程 open lessons (`finline:life:guest`, `GuestSync`) is untouched (B8).

### B6 / D8: an existing account on a device with a guest life
- The account keeps its life. The cookie is cleared, and the claim redirects to `/life?trial=dropped`. `LifeHome` keeps the note in state, then removes the query with `router.replace`, so 「這台裝置上的試玩沒有存進帳號。」 shows once and not after a reload. On a phone it sits at the top of the home; on desktop it gets its own row above the sign.

### D17: 存下我的學習卡
- `components/LearnCard.tsx`, shown under the code on the sign-up page. It draws a 1080×680 PNG in the browser: the metro stripe, 「錢途 Finline 學習卡」, the nickname, the code, and 「換手機或電腦時，用這組代碼接著上課。不要給別人看。」 Colors come from the tokens.
- On a phone it opens the share sheet (儲存影像). Elsewhere it downloads `finline-學習卡.png`. There is no QR code. The code is not in a URL or the file name, and the picture is never uploaded.

### Tests (B9)
`tests/lifeGuest.test.ts` (7 tests) and `tests/support/guestLifeFlow.ts` (dev store, run in a child process) cover:
- a guest playing months 0 and 1 without an account;
- the sign-up ask after month 1;
- the same list giving the same story under two seeds;
- a tampered list refused whole;
- the account getting exactly the replayed story;
- a repeated claim being harmless;
- D8 leaving the account's story unchanged;
- a refused list keeping the school at month 0;
- no ledger rows and no 徽章 from the replay, even with a milestone in it;
- the redirect wiring;
- D17 having no QR and no code in a URL or file name.

## Migrations
None.

## Checks
These all pass:
- `npx tsc --noEmit`
- `npx eslint .` (0 warnings)
- `npm run check` (353 tests, plus the content, contract, contrast and design checks)
- `npm run check:names` (0 hits)
- `npm run build`

## Unsure, or for you to decide
- **The cap.** A guest stops at the end of month 1. After 先不要 they can look around the home but can't play month 2 until they sign up. That matches "up to the cap"; say if you want 先不要 to say so more plainly.
- **A visitor can type `/life?trial=dropped`** and see the D8 note once. It's harmless; it changes nothing.
- **Cookie size.** 16 short actions fit well under 4 KB. If a later phase adds more guest months, the cap needs rechecking.
- **The repeated-claim check** compares school, decisions, stage and prologue month. If a student somehow played their own months with exactly the guest's choices and school, the claim counts them as the same life and shows no note. Their life is unchanged either way.
- **The learning card on desktop** downloads straight away. Some school computers block downloads; the note then says to take a screenshot.

## Screenshots
Phone (390×844) and desktop (1440×900) in `docs/archive/redesign/master-fix/phase-b/`. Desktop files start with `desktop-`.

| File | Shows |
|---|---|
| 01–02 | 開始你的人生: character, then school (signed out) |
| 03a–c | Month 0: 零用錢 and save first, the phone card, the summary |
| 04 | The home after month 0 (10 月); 消費線 is the next stop on the route |
| 05a–c | Month 1: payday, the part-time card, the summary |
| 06 | The sign-up ask: 存下這個人生，下次接著過 |
| 07 | After sign-up: the code and 存下我的學習卡 |
| 07b | The learning card image the button saves |
| 08 | `/life` after sign-up: the guest's two months carried (11 月, NT$12,202), no note |
| 09 | D8: an existing account on a device with a guest life keeps its own life and sees the note once |

## 5-minute phone test
1. Use a private window, signed out. Tap 開始你的人生, pick a character and a school. You land on the 人生 screen in 9 月, not in a course.
2. Play month 0 (save first, the phone card, the summary). Scroll to 手機: the chapter message says 存下這個人生之後開始.
3. Play month 1. After its summary the home asks 存下這個人生，下次接著過.
4. Tap 建立帳號，繼續過, then enter a nickname. Under the code, tap 存下我的學習卡 and save the picture to Photos. Check the nickname and code on it.
5. Tap 開始上課. You are on 人生 in 11 月 with the same net worth as before. No grey note appears.
6. In a new private window, play month 0 as a guest. Then sign in with an existing code. Your own life is there, with 這台裝置上的試玩沒有存進帳號 at the top. Reload: the note is gone.
