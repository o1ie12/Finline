@AGENTS.md

# Finline rulebook (read this first)

## Who decides
Ryan and Oliver. Anything on the ask-first list needs a yes from one of them in the chat before it is built.

## The reader
A Taiwanese high school student, 15 to 18, on a phone, with two minutes and no reason to trust us yet. They are afraid of looking stupid about money. Teachers and partners are the second reader and live in 課程 and /teachers.

## The one sentence
錢途是給台灣高中生的理財遊戲：先玩兩分鐘的一局，再從 16 歲過一次自己的人生。

## Rules that never break
1. Education, not advice. Never tell a student what to buy, sell or sign up for. No single stocks. No "you should".
2. Every number a student might repeat comes from code or from content/sources.ts with a checkedOn date. Never type a figure into prose.
3. No outcome claims, reviews or user counts without real data.
4. Minors' data: store the least we can. No real names. Never log an access code.
5. A student never has to read before they can play.
6. No fear, guilt or regret pitches. Show what happens and let them decide.
7. Copy rules stay: no emoji and no 我們 (scripts/check-design-static.mjs), no 證書/認證/證照/資格 (scripts/check-content.ts).
8. The brand book (docs/brand.md) is frozen. A change to it needs both owners.

## Ask first
- Any migration, any change to auth, access codes, cookies or what we store.
- Any new third-party service, script or font.
- Any change to docs/brand.md, the tab list, or the one sentence.
- Deleting a route, a table or a test.
- Anything that sends student data anywhere new.

## How to work
- Read node_modules/next/dist/docs before using a Next.js API (see AGENTS.md).
- One phase per branch. npm run check must pass. Write a report in docs/archive/redesign/.
- Never point .env.local at production. Migrations are applied by hand.

# Architecture notes

Dated notes on how the site is built, oldest first. The rulebook above wins where they disagree.

## Architecture after the 2026-10 redesign

- **Route groups.** `app/(site)` = public pages (landing, lines catalogue, signup, class mode) with the site header and footer. `app/(game)` = every page after login, inside the game shell (`app/(game)/layout.tsx`: station scene, top bar with streak and settings menu, no header or footer). Tokens live in `app/(game)/game.css`, scoped to `.game-shell`. No URL changed.
- **Life game** (`lib/lifeGame/`): pure engine, server-run. `engine.ts` applies one `Action` per turn phase (payday → saveFirst → bills → actions → event → ledger); every balance change books both the net-worth and the cash identity (tests/lifeGame.test.ts). Prices are real 0050/0056 monthly closes from `SEED_ROWS`. The browser gets `publicState()` + `turnView()` only (hidden rolls stripped). API: `GET /api/life-game`, `POST /api/life-game/action`. Unlocks are derived from line completions on every load (`unlocks.ts`), never stored as truth.
- **Task engine** (`lib/tasks/`, `components/tasks/`, `components/documents/`): content is data in `content/lines/<slug>.ts` (`LineContent`). Station and 加碼任務 results go to `task_results` via `POST /api/task` (scored on the server) and mark the station done on a pass or the second attempt. A line's terminal task set posts to `/api/simulation` with a `taskSetId` and is a `simulation_runs` kind (`lib/tasks/terminal.ts`, registered in every exhaustive switch). Station kinds are registered in `lib/tasks/kinds.ts`. `scripts/check-content.ts` and block A2 of `scripts/check-sim-contract.ts` enforce both.
- **New kinds:** terminal task kinds in `TERMINAL_TASK_KINDS` (11). Old kinds are unchanged and still render.
- **Migrations 21-26:** `life_game_saves`, `students.avatar`, `daily_activity`, `task_results`, class life rooms (`class_rooms.kind/seed`, `class_participants.team`), RLS on `line_completions`. Each has a down file; `supabase/test/run-redesign-migrations.sh` tests them on a throwaway cluster.
- **Profile** gains optional `goal`, `careerPriority`, `savedTools`, `seenFullRides`, `onboardedVersion`; 信用線's `creditRecord` now comes from the statement task at station 4.
- **Plan and sources:** `docs/archive/redesign/plan.md` (decisions, conflicts), `docs/sources.md` (verified figures).

## Course platform (2026-11-12)

- **Program → course → module → item.** A line is a course (code, track, topic area, prerequisites, objectives in `content/curriculum.ts`); a station is a module. `lib/curriculum.ts` `courseOutline(slug)` derives the syllabus (items, minutes, scored questions, pass mark, documents) from the line's content; never type a count or a module list by hand. `tests/curriculum.test.ts` holds it to `lineStats`.
- **Pages.** `/line/[slug]` = the course page (`components/course/CoursePage.tsx`); `/lines` and the 課程 tab (`/map`) = the catalogue (`Catalogue.tsx`); `/today` = 學習 (`LearnHome.tsx`); `/grades` = 成績. Grades use one rule (`lib/grades.ts`): best attempt; a second-attempt completion under the pass mark is 已完成，未達標, never 通過.
- **人生 is the main product** (`NEXT_PUBLIC_LIFE_MAIN`, `lib/flags.ts` `LIFE_MAIN`): on by default, production included, since 2026-12-05. `NEXT_PUBLIC_LIFE_MAIN=0` in Vercel and a redeploy turns it off and the site goes back to the course-only site. Reports: `docs/archive/redesign/life-phase-*-report.md`.
- **Life simulation** is out of the main path behind `NEXT_PUBLIC_LIFE_SIM` (`lib/flags.ts`, default off): a finished module goes to the next module. The engine and `/turn`, `/status`, `/moves` remain; `=1` and a redeploy restores the tabs, the 人生 step and the month between modules.
- **Look (third pass, 2026-11-12):** a quiet dashboard. Shared parts in `components/course/kit.module.css` (ink button, plate, card, glass, sign, dots, level). Glass only on floating chrome; color is the line's own, spent on the plate, the route and a tint behind a document. `DocArt` draws a task's real document as artwork. No ink outlines or hard shadows (tried and rejected as loud).
- **試做一題:** one scored question per course on the course page, no session: `lib/coursePreview.ts` picks it, `POST /api/preview` scores it; the page never holds the answer.
- **Loading:** `components/loading/TrainLoader.tsx` via `app/(app)/loading.tsx` and `app/(game)/loading.tsx`.
- **Copy rules still apply** to the new pages (`scripts/check-content.ts`): no 證書/認證/證照/資格, no reviews or outcome numbers without real data. Report: `docs/archive/redesign/12-curriculum.md`.

## Module player and the return loop (2026-11-13)

- **Player.** A module runs in `components/player/ModulePlayer.tsx` (one question per screen; `NEXT_PUBLIC_PLAYER=0` returns to `StationWorkspace`). Each answer is checked at once by `POST /api/task/check` (`lib/tasks/check.ts`: same resolved task, student and attempt as the final submission; stores nothing). The attempt is still recorded once, by `submitTask`, when the module ends. 我有把握 / 我是猜的 is stored as `TaskResult.confidence`. Sorting is `TapSort.tsx` (no dragging). The end is `EndCard.tsx`.
- **Play before sign-up.** A course's first module (`isOpenLesson`) renders for a signed-out visitor with the visitor key `GUEST`; `POST /api/task` without a session scores it and stores nothing. The answers wait in `localStorage` (`finline:guest:pending`) and `components/player/GuestSync.tsx` sends them once on a signed-in page with `guest: true`, scored against the visitor's draw.
- **錯題夾.** `lib/review.ts` (pure, tested) decides what is in the folder from the latest attempt per module; `lib/reviewView.ts` adds names and links; `/review` lists it; `/line/[slug]/station/[n]?review=1` asks only the missed steps with the rest carried (`reviewRedo`). A step with `drawCount` is always asked again.
- **Weekly goal.** `weekModules` / `weekGoal` in `lib/review.ts`, `profile.weeklyGoal`, `POST /api/week-goal`, `components/course/WeekGoal.tsx`. No streak on the course home.
- **Completion card.** `components/course/ShareCard.tsx` on `/line/[slug]/certificate`: drawn on a canvas in the browser, colours read from the tokens (no raw hex in `components/course`).
- **Landing.** The main button starts the first module; a `SampleQuestion` replaces the list of steps (`tests/flow-copy.test.ts`).
- No migrations. Notes and what was verified: `docs/archive/redesign/13-player.md`.

## Teachers and class mode (2026-11-14, branch `feat/teachers`)

- **Pages.** `/teachers` (給老師) and `/teachers/[slug]` (a lesson plan per course, with print CSS and a worksheet) in `app/(site)/teachers/`. Everything on a plan comes from course data through `lib/lessonPlan.ts`; fixed labels are the spec's. `coursePeriods()` there is the one source for 節數 (also on the course page).
- **Class mode rules** are pure in `lib/classRooms.ts` (code alphabet, 12-hour close, 3 open rooms, join limit, results by question); `lib/classGuard.ts` applies them in the `/api/class/*` routes. Hosting needs a session; joining a quiz room does not.
- **migration-27** (`class_rooms.host_student_id`, `last_active_at`, `class_participants.answers`, `class_join_attempts`) is applied by hand. `lacksMigration27()` in `lib/db.ts` makes every use fall back on a database without it.
- `/signup?next=` is honoured for a plain path on this site (`lib/safeNext.ts`).
- **Follow-up (same day):** a plan carries no answers (the page is public); unit budget is 30 minutes with the full 10-minute close (master fix Phase G3; it was 35 with a 5-minute close above 30); a quiz counts correct answers only and the class screen shows no student's score or place; wrong codes are limited to 10 per device cookie and 50 per address (`dev:`-prefixed keys share `class_join_attempts`), hashed with a server-only salt.
- **Class tests on a real database:** `E2E_REAL_DB=1` makes `tests/e2e/teachers-e.mjs` and `class-e.mjs` use one test account and delete what they create (`tests/e2e/realDb.mjs`). Never edit `.env.local` to point at production.
- Report and open questions: `docs/archive/redesign/12-teachers-report.md`. Tests: `tests/teachers.test.ts`, `tests/e2e/teachers-e.mjs`.


## 路線, kept class codes, the weekly board (master fix Phase H, 2026-12-06)

- **One 路線 page.** `/lines` and `/map` both render `components/route/RouteHub.tsx`: 清單 (the catalogue, or the 課程 board with 人生 on) or 路線圖 (`?view=map`, `lib/routeMap.ts` + `MetroMap`), with 轉乘站 under both. `/transfer` only redirects to `#transfer`; `/transfer/[id]` is unchanged. In the signed-in frame the hub is the scroll box (`fit="board"`).
- **Kept class codes** (migration-35, `class_rooms.keep_until`, applied by hand): quiz rooms only, 120 days (`KEEP_DAYS`), still counted toward the 3 open rooms. `/api/class/keep`, `/api/class/again`, `/api/class/mine`; `lacksMigration35()` falls back.
- **本週看板** (groups spec Phase 4): `groups.board_enabled`, owner switches it (`boardOn` / `boardOff`); `boardOf` in `lib/groups/server.ts` uses the weekly card's rules (`lib/groups/card.ts`) on `score_events` and `student_badges`.
- Report: `docs/archive/redesign/master-fix-phase-h-report.md`. Tests: `tests/phaseH.test.ts`.

## 人生 home: the room as the page (2026-12-06, branch `feat/life-home-room`)

- `/life` on desktop is the room (`LifeRoom fit="wide"`) with floating cards: the left card (`data-life-side`; the shell sidebar steps aside via `:has`), wall text with the birthday line, 通知 + 錢 on the right, the next-step bar at the bottom. Styles: `components/life/dash.module.css`.
- `lifeView` gains `years`, `recent`, `upcoming`; stations in `lib/lifeGame/birthdayLine.ts`. Birthday changes are plain ink, never red or green. Tests: `tests/lifeHome.test.ts`.
- Report and screenshots: `docs/archive/redesign/life-home-room/`.

## User flow restructure (2026-12-06, branch `feat/user-flow`)

- **Events.** `product_events` (migration-36, applied by hand) holds anonymous events: `fs_anon` cookie, no names or codes, deleted after 120 days by `delete_old_product_events()` (monthly, `supabase/README.md`). The allowlist is `lib/events.ts`; the browser sends with `track()` (`lib/track.ts`), the server with `logEvent()` (`lib/eventsServer.ts`). `npm run funnel:report`.
- **`proxy.ts`** sets `fs_anon` and, on `/` only, `fs_v` (the hero test, `NEXT_PUBLIC_LANDING_SPLIT`). Cookies go on the request too, so the same render reads them.
- **`/try/scam`**: 詐騙線's game with no account (`FraudSim guest`, `useSimRun` `{ guest }`), result in sessionStorage `fs_guest_game` (`lib/tryGame.ts`).
- **Home** (migration-37, `students.home`): `homeFor(home)`; `POST /api/account/home`; 設定 打開錢途時先到; `fs_home` mirrors it. A sign-up whose `next` is a course page makes 課程 the home.
- **Tour offer**: `story.tourOffered`, `STATE_VERSION` 5, the `tourOffer` story action (guest-safe).
- **練習**: `lib/practiceShelf.ts` decides met lines; `lineMeetsAt()` in `lib/lifeGame/chapters.ts`. The page never creates a save.
- Report and screenshots: `docs/archive/redesign/user-flow/`. Tests: `tests/userFlow.test.ts`, `tests/events.test.ts`, `tests/funnel.test.ts`.

## Rebuild Phase 1: brand, one token file, floors (2026-12-13)

- **`docs/brand.md`** is the design language (frozen once both owners sign). The rulebook at the top of this file is `docs/rebuild.md` section 3; `tests/rebuildBrand.test.ts` holds it word for word.
- **`app/tokens.css` is the only token file**: `--life-*`, `--tt-*`, the Tailwind `@theme`, the station palette. No stylesheet outside it holds a hex colour, and every radius reads a `--r-*` token (a drawing marks its line with an `art` comment).
- **`NEXT_PUBLIC_TABS_V2`** (`TABS_V2`, `lib/flags.ts`): the root layout sets `data-v2` on `<html>`; the `[data-v2]` block at the end of `app/tokens.css` folds corners to 4px and 8px (the tab bar keeps `--r-tabbar` / `--r-tab`), turns money direction to ink and drops IBM Plex Mono. Off in Production until Phase 9, which folds the block into the values above it.
- **Money direction** is `--delta-up` / `--delta-down` (and `text-up` / `text-down` in the older sims) with a sign and an arrow (`lib/moneyDirection.ts`). `--good` / `--bad` are for answers and status. `--life-up` and `--life-down` no longer exist.
- **`components/site/PublicHeader.tsx`** is the one public header (flat, no glass), on `app/(site)` and the signed-out course page with the flag on; `useHeaderSession` is shared with `SiteHeader`, which stays for production until Phase 9.
- **`scripts/check-design-static.mjs`** (rules in `scripts/lib/designRules.mjs`): hex in stylesheets, text under 12px, px radius and stray tokens everywhere; copy and component hex in the rebuilt folders, now with the public site and the sims. 我們 is allowed only in `/about` (the founders' voice) and in `/privacy` and `/terms` until the lawyer's review.
- `npm run test` loads `tests/env.mjs`, which sets `NEXT_PUBLIC_LIFE_MAIN=1` the way `next.config.ts` does.
- Owner's answers (2026-12-13): `/about` and the founders' sentences may say 我們; a switch stays round (`--r-switch`); Phase 3 does decision 11 (學生永遠免費).
- Report and screenshots: `docs/archive/redesign/rebuild-phase-1-report.md`, `docs/archive/redesign/rebuild-phase-1/`.

## Rebuild Phase 2: four tabs, one frame, the sign-up ask, longer codes (2026-12-13)

All behind `NEXT_PUBLIC_TABS_V2`.

- **Tabs.** `TABS` in `components/ui/TabBar.tsx` has a fourth branch: 首頁 `/`, 遊戲 `/games`, 人生 `/life`, 課程 `/map`, the same for a visitor (`guest`) and a student. `lib/activeTab.ts` decides the lit tab; 組隊, `/try/…` and a practice run belong to 遊戲. 設定 opens from the avatar; 組隊 from the 跟朋友比 row on 遊戲.
- **One frame.** Public pages sit beside the same bar: `app/(site)/layout.tsx` + `components/site/SiteTabs.tsx` + `siteFrame.module.css` (no glass on a public page). `PublicHeader` is phone-only now and has no links; on a desktop the sidebar holds 登入 and 免費註冊. `TabFrame` gives a visitor that header (`header={false}` when the page draws it, as the course page does).
- **遊戲.** `app/(app)/(tabs)/games/page.tsx`, open to a visitor; `content/games.ts` lists the games that run with no account (one until Phase 4). The student's shelf comes from `components/practice/loadShelf.ts`, shared with 練習. `/practice` redirects to `/games`.
- **Home `games`.** `StudentHome` gains `games` (migration-38 and its down file, applied by hand). `HOME_HREF` did not change: a new account stores `games` (`homeFromNext`), everyone else keeps their home. Before migration-38 `setStudentHome` answers "unavailable" (23514) and the account lands on 人生.
- **The ask.** `lib/guestPlays.ts` counts a guest's finished games on the device (`fs_guest_plays`); `components/onboarding/KeepProgress.tsx` (留住你的進度, one field) shows after the second, and in the guest life's last card. Sign-up takes a nickname only; `grade` is stored as `""`. A guest is not offered the tour; it comes after sign-up.
- **Codes.** `lib/codeLength.ts` (client-safe) and `lib/accessCode.ts`: new codes are 8 characters with a letter and a digit, 6-character codes keep working, a class room code stays 6. Wrong codes go through `codeLoginShut` / `countWrongCode` in `lib/rateLimit.ts`: the address's limit, plus `LOGIN_FAILS_SITE` (300 an hour, the whole site, counters from migration-29). A code session also carries the signed `fs_uid` (`uidCookieFor` in `lib/session.ts`) so a site-wide stop does not sign it out.
- Report, open questions and screenshots: `docs/archive/redesign/rebuild-phase-2-report.md`, `docs/archive/redesign/rebuild-phase-2/`. Tests: `tests/rebuildTabs.test.ts`.

## The 2026-12-13 look, batch 1 (behind `NEXT_PUBLIC_TABS_V2`)

- **Palette.** The `[data-v2]` block of `app/tokens.css` now holds a warm stone paper, forest ink, jade (`--accent` fills, `--accent-ink` text), amber (`--amber`, `--warn`), coral (`--coral`, `--bad`), corners 6/10/12px, `--e-lift` for the one lifted thing, `--r-badge`. `[data-v2] .life` re-points 人生. Each token is declared once in the block (`tests/rebuildBrand.test.ts`).
- **Money** with the flag on: out is coral, in is jade, always with the sign. This and the palette are `docs/brand.md` section 9, a proposal until Oliver signs.
- **`components/site/BrandMark.tsx`** is the mark, in `TabBar` and `PublicHeader`.
- Component styles for the look are `:global([data-v2])` blocks at the end of the module they change (`ui.module.css`, `lifePreview.module.css`, `payslip.module.css`, `landing.module.css`, `sample.module.css`). `PlatformPanel` is flat forest with the flag on.
- `scripts/check-contrast.mjs` has a `v2` set for this palette.
- Report and screenshots: `docs/archive/redesign/look-2026-12-13-report.md`, `docs/archive/redesign/look-2026-12-13/`.
- **Tabs on 人生, 全螢幕 (same day).** `/life/start` sits in `TabFrame` with the flag on. `components/life/FullScreen.tsx` sets `data-life-full` on `<html>`; `tabs.module.css` and `dash.module.css` hide the tabs, a visitor's header and the home's left card. Nothing is stored; unmount clears it.
- **First-run picture (same day).** With the flag on, `LifeStart` renders `LifePreview` (`avatar`, `compact`) beside its form (`components/life/startSplit.module.css`); the character being picked stands in the room.
