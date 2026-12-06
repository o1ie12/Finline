# User flow restructure (2026-12-06, branch `feat/user-flow`)

The build spec in six phases, one commit each. Decisions D1–D9 are unchanged.

## What changed

- **A: product events.**
  - Migration 36 (`product_events`, `delete_old_product_events()`).
  - `proxy.ts` sets `fs_anon` and, on `/` only, `fs_v`.
  - Routes and code: `POST /api/events` (allowlist in `lib/events.ts`, 120 per anon per 10 minutes); `track()` in the browser; `logEvent()` on the server.
  - `npm run funnel:report`.
  - The privacy page has a new sentence.
- **B: no-account game and the landing test.**
  - `/try/scam` plays 詐騙線's 60-second game in guest mode. Nothing is posted and there is no coach.
  - The result is kept in sessionStorage `fs_guest_game`, so a refresh shows it again.
  - The landing hero splits by `fs_v` behind `NEXT_PUBLIC_LANDING_SPLIT`.
  - A signed-in student sees 回到課程, or the usual way home.
- **C: the first two minutes.**
  - 我想先上課 is added to `/life/start`.
  - New events: `life_start_done {from}`, `first_choice {seconds}` and `guest_wall`.
  - 要看一下畫面怎麼看嗎？ is asked once, after month 0's summary.
  - `STATE_VERSION` 5 adds `story.tourOffered`.
  - The unused `?welcome=1` is removed.
- **D: 練習.**
  - Every line is listed. Met lines are playable; the rest are locked cards with `lineMeetsAt()` and a sheet that points to the course.
  - The page reads the save and never creates one.
- **E: home.**
  - Migration 37 (`students.home`).
  - `POST /api/account/home`, and 打開錢途時先到 in 設定.
  - `?next=` on course sign-up links.
  - The `/map` card for course-home students.
  - A dev-store test for life → course.
- **F: `/class`.** The page links to `/lines`.

## Screenshots

All from the dev store with `USE_DEV_STORE=1 NEXT_PUBLIC_LIFE_MAIN=1 NEXT_PUBLIC_LANDING_SPLIT=1`, at 1440×900 (`-desktop`) and 390×844 (`-phone`). Students were seeded directly. The dev store was restored afterwards.

| File | What |
| --- | --- |
| `01-landing-game`, `01-landing-life` | the two hero versions (`?v=`) |
| `02-try-scam-intro`, `-mid`, `-result` | the game; `-result-phone-full` is the whole result page |
| `03-life-start` | a new student's first step, with 我想先上課 |
| `04-life-first` | `/life?first=1` right after 開始 |
| `04-life-tour-offer` | after month 0's summary |
| `05-practice-new`, `05-practice-sophomore` | no life yet; a 大二 save |
| `06-locked-sheet` | 想現在就玩？ |
| `07-settings-home`, `07-map-life-card` | a course-home student |
| `08-class` | the new link |

## Notes

- **The same 22 cards each game.** The scam game's cards come in a fixed order (`FRAUD_CARDS`), so 再玩一次 plays the same set again, as the sim's own retry does.
- **What the result card counts.** `{caught} / {total}` counts the scam cards the player answered. When none was answered, it counts all 13.
- **Where `from` comes from.** `life_start_done`'s `from` is read from `?from=`.
  - The game sends `game`.
  - The landing's links now send `landing`; a client-side link leaves no referrer to read.
  - Anything else is `direct`.
- **The tour offer is a story action** (`tourOffer`), so it is replayed with a guest's list.
  - It is not a turn, so the guest limit does not refuse it.
  - A save already past month 0 reads as answered after migration, so current players are not asked.
- **No variant when the flag is off.** With `NEXT_PUBLIC_LANDING_SPLIT` off, no `fs_v` is set and events carry no variant. The funnel groups them as `none`.
- **Events written on the server.** `chapter_open` / `chapter_done`, `signup_done` and `home_set` are logged by the server.
- **Database files.** `supabase/schema.sql` was rebuilt; it had been stale since migration 28. `setup-local-db.sh` was not extended; it stops at 27.
