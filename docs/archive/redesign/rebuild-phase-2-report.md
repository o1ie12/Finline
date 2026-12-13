# Rebuild Phase 2 report: four tabs, one frame, the sign-up ask, longer codes

2026-12-13. Branch `claude/kind-lovelace-602stl`, same PR as Phase 1 (#32), its own commit. Spec: `docs/rebuild.md` section 5.
Everything below is behind `NEXT_PUBLIC_TABS_V2`. With the flag off the site behaves as it does on `main` today, with one exception noted in 2.6.

## 1. What changed

**Tabs and frame**
- `components/ui/TabBar.tsx`: a fourth branch, 首頁 `/`, 遊戲 `/games`, 人生 `/life`, 課程 `/map`. The same bar for a visitor and a student.
- One frame. Public pages (`app/(site)/layout.tsx`, `components/site/SiteTabs.tsx`, `siteFrame.module.css`) now sit in the same frame as the signed-in screens: the bar at the bottom on a phone, the sidebar on a desktop. On a public page the bar has no glass (the brand book bans it there); the desktop sidebar is flat with a hairline everywhere.
- Phone, signed out: the flat header stays on top of every page, so 登入 is always there (public pages, the course page, a visitor's tab screens through `TabFrame`). 課程目錄 left the header: the tabs are the navigation, so 登入 fits down to the narrowest phone. Desktop, signed out: the sidebar ends with 登入 and 免費註冊.
- 設定 opens from the avatar: the student's head is the fifth cell of the phone bar; on a desktop the name card at the top of the sidebar is the link.
- 組隊 opens from 遊戲 (the 跟朋友比 row). `/groups` and `/join/…` are unchanged and light the 遊戲 tab.
- `lib/activeTab.ts` knows the four tabs: `/try/…`, a practice run, `/invest-replay`, 組隊 belong to 遊戲; `/lines` and course pages to 課程; 首頁 is `/` only.

**遊戲**
- `/games` (`app/(app)/(tabs)/games/page.tsx`): open to a visitor. It lists the game that already runs with no account (`content/games.ts`: 60 秒抓詐騙), 開始你的人生 and 跟朋友比, as rows with a hairline, not cards. A student also sees the shelf 練習 showed, by the same rules (`components/practice/loadShelf.ts`, shared by both pages).
- `/practice` redirects to `/games`. `/lines` and `/map` still render `RouteHub`.

**Home**
- `students.home` takes `games`: `supabase/migration-38-student-home-games.sql` and its down file. Not applied. A new account gets `games` with the flag on (`homeFromNext`), unless it signed up from a course page (課程) or from the life (人生). A student who has a home keeps it.
- Before migration 38 the database refuses `games` (23514); `setStudentHome` answers "unavailable" and the new account lands on 人生. 設定 gains the 遊戲 option.

**Onboarding**
- A guest's finished games are counted on the device (`lib/guestPlays.ts`, localStorage `fs_guest_plays`: a count and one flag, nothing else). After the second finished game the result page shows 留住你的進度 (`components/onboarding/KeepProgress.tsx`): one field, 暱稱. 先不要 ends it; it does not come back by itself.
- At the end of the guest's months in the life, the existing card becomes the same ask, with the character's nickname already filled in.
- Sign-up asks for a nickname only (the sign-up page too). 學校 and 年級 are gone from the form; the `grade` column keeps `""`.
- The tour is offered after sign-up, never to a guest. It still has 不用.
- The result page's second button is 再玩一局 and goes to `/games`.

**Login codes** (ask-first; Ryan said build it)
- A new account's code is 8 characters, always with a letter and a digit (`lib/accessCode.ts`, `lib/codeLength.ts`). 6-character codes keep working. The forms take 8 and stop naming a length.
- Site-wide limit on wrong codes: 300 an hour across all addresses (`LOGIN_FAILS_SITE`). Past it no code is looked up, right or wrong, until the hour ends: the form, link-by-code and the code cookie. It uses the counters that already exist (migration 29), so there is no second migration.
- So that a site-wide stop does not sign every student out, a code session now also carries the signed `fs_uid` cookie that Google sign-in already uses (set at sign-up, at login and by `GET /api/session`). A session with it is not a code lookup and stays in. **This is a cookie change.**

## 2. Where this differs from the spec, or from what you might expect

1. **`HOME_HREF` did not change.** The spec says `HOME_HREF` and `homeFor()` return `/games` for a new account. `HOME_HREF` is what every existing 人生 student lands on, so changing it would move them, against "a student who already chose a home keeps it". Instead a new account stores `home = 'games'` and `homeFor('games')` returns `/games`. Same result for new accounts, nobody else moves. Needs migration 38 to take effect.
2. **遊戲 is thin until Phase 4.** One game runs for a guest today (詐騙). "The second finished game" is therefore the same game twice. A student still sees locked lines in the shelf; "every game is open" is Phase 4.
3. **A guest's game results are not carried into the account.** Nothing stores them yet (`game_plays` is Phase 4). The ask does not claim it: it says you can carry on from another phone. The life and module answers are carried, as before.
4. **The landing hero is not a choice yet.** That is Phase 3, scene 1. Today the fastest way from `/` to a finished game is the 遊戲 tab.
5. **Desktop public pages have no top header.** The sidebar replaces it. On `/life` at desktop width the life draws its own left card and the sidebar steps aside (as before), so a guest there sees 登入 only inside the life's own card.
6. **One change is live with the flag off.** `GET /api/session` used to look up a cookie's code even when its address was over the wrong-code limit, and clear the cookie if it was wrong. That told a blocked guesser "wrong". It no longer looks anything up while blocked. Nothing a student can see changes.
7. **`/life/start` and the station player have no tab bar.** Unchanged: they are one-task screens.
8. **Google sign-up still asks for 學校 and 年級.** Only the code sign-up became one field.
9. **The legal pages still say 六碼.** `/terms` (and the sign-up wording in `/privacy`) were not touched: they wait for the lawyer. They must be corrected before the flag goes on in Production.
10. **Stronger codes are not live.** They are behind the flag like everything else, so Production keeps issuing 6-character codes until Phase 9. See question 1.

## 3. Checked, and how

- `npm run check` on a clean environment: exit 0. 460 tests, 0 failures. check-content 0 errors, check-contrast 78 pairs 0 misses, check-design-static 0 problems (now also reads `components/onboarding`, the 遊戲 page and `content/games.ts`).
- `tests/rebuildTabs.test.ts`: 12 tests (tabs, home, code shape, the limit rule, the ask rule, storage, flag wiring, no code in a log or key, migration files).
- Four older tests pinned code that moved (the wrong-code helpers, the shared shelf loader, the layout, the 設定 hint). Each was re-pointed to hold the same guarantee where the code now lives. None deleted, none skipped.
- `npx tsc --noEmit` clean. eslint clean on every changed file. `NEXT_PUBLIC_TABS_V2=1 npx next build`: exit 0.
- Migration 38 up and down on a throwaway Postgres 16 cluster (`supabase/test/run-redesign-migrations.sh`): ALL PASS, 366 checks, including down on its own, down twice and up twice.
- In a real browser at 375px, flag on, local dev store:
  - `/` → 遊戲 → 詐騙 → result, no account: 16 seconds in the script (the done-when is under 60).
  - No ask after game one; the ask after game two; sign-up with one field; an 8-character mixed code; lands on `/games`; `fs_home=games`.
  - Login with the new code (typed lower case) works; a 7-character code is refused.
  - Guest life: two months, the ask with the nickname filled in, sign-up, life carried over, home 人生, the tour offered only after sign-up.
  - `/practice` → `/games`.
- The site-wide limit, against the running server: 300 wrong codes from 250 addresses; then the right code from a clean address is refused with 現在暫時不能用代碼登入; a session with `fs_uid` stays in; a code-only cookie is refused but not cleared; nothing about a code in the server log.
- Flag off: no `data-v2`, old header, old tabs, `/games` is the not-found page, `/practice` as before, sign-up needs 年級, the code is 6 characters, no `fs_uid`, `GET /api/session` returns the name only.

## 4. Not checked

- A real phone. Only Chromium at 375px and 1440px.
- A real Supabase database. The `games` fallback relies on the check violation arriving as code 23514, as other fallbacks rely on their codes; it was not run against PostgREST.
- Google sign-in, class rooms and the old game shell with the flag on, beyond loading.
- The four tabs at 6x CPU throttle, a screen reader pass, the print layout of `/teachers/[slug]` inside the new frame (the sidebar is marked no-print).
- Flag-off pixel comparison against `main` was not repeated for Phase 2; the flag-off branches are the old code paths and were checked by behaviour (section 3).

## 5. Every new line of Chinese

| Where | Line |
| --- | --- |
| Tab bar | 首頁 · 遊戲 |
| `/games` title, meta | 遊戲 · 不用帳號就能玩的理財遊戲：先判讀一連串訊息，看看哪些是詐騙。 |
| `/games` lede, visitor | 不用帳號就能玩。玩完會看到發生了什麼事。 |
| `/games` lede, student | 每次情況都不一樣，結果不會改變你的人生。 (the second half of 練習's sentence) |
| `/games` row | 一連串訊息傳進來：哪些是日常，哪些是詐騙話術。 · 玩 |
| `/games` row | 每個月領薪水、繳帳單，做自己的決定。 · 開始 |
| `/games` row | 跟朋友比 · 開一個隊，或用組隊碼加入。 · 有帳號才能組隊。開一個隊，或用組隊碼加入。 · 組隊 |
| `/games` shelf | 更多遊戲 · 在人生或課程裡遇過的，都可以在這裡重玩。 |
| The ask | 留住你的進度 · 取一個暱稱就好。之後換手機或電腦，也能接著玩。 · 請填一個暱稱。 · 建立帳號 · 繼續玩 |
| Game result | 再玩一局 |
| Landing, signed in | 回到遊戲 |
| 設定 | 遊戲 · 之後打開錢途，會先到遊戲。 · 進度都會互相算。 |
| Sign-up | 只需要暱稱。 · 只要一個暱稱，拿到一組代碼就能開始。不收真實姓名或電話。 · 輸入代碼 · 用建立帳號時拿到的代碼，… |
| Tour | 你的登入代碼在這裡，換手機或電腦時要用。… (the 6 碼 is dropped) |
| Limit | 現在暫時不能用代碼登入，請一小時後再試。 |

The number on the sign-up page ("一組 8 碼代碼") comes from `newCodeLength()`.

## 6. Questions for the owners

1. **Do you want the 8-character codes and the site-wide limit live before Phase 9?** They are behind the rebuild flag, so Production stays on 6-character codes for now. I can give them their own switch so they go live on their own. My advice: yes, do it; it is the one part of this phase that protects real students today.
2. **300 wrong codes an hour for the whole site: is that the right number?** Lower is safer against guessing and easier to trigger on purpose. When it trips, nobody can sign in by code for up to an hour; students already signed in stay in.
3. **Is the extra `fs_uid` cookie on code sessions acceptable?** It is the same signed cookie Google sign-in uses and holds no new data. Without it a site-wide stop signs every code student out.
4. **年級 is no longer collected at sign-up with the flag on.** Does any teacher report or partner need it? If so, say where and it can be asked later, not at the door.
5. **Migration 38** is ready for you to apply by hand when you want new accounts to land on 遊戲. Until then they land on 人生.
6. **`/terms` and `/privacy` still describe a six-character code and the old sign-up fields.** Who is taking that to the lawyer?

## 7. Screenshots

`docs/archive/redesign/rebuild-phase-2/`, flag on. 20 at 375px, 6 at 1440px: home, games (visitor and student), lines, course page (visitor and student), sign-up, about, teachers, the game, its result, the ask, the code (a made-up code in the picture), 設定, 組隊, 課程, and the guest life before the ask, at the ask and at the tour offer after sign-up.
