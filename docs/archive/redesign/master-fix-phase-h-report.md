# Master fix spec, Phase H: one 路線 page, kept class codes, the weekly board (report)

Branch `fix/phase-h`, stacked on `fix/phase-g` (PR #27). Written 2026-12-06.

## Read this first
1. **The spec marks this phase "later, only if the test says so".** You asked for every phase, so it is built. Two of its three parts change what students see on merge:
   - the 路線 page (H1);
   - the 本週看板 section on a group page (H3), but only once a group's owner turns it on.

   Kept class codes (H2) need migration 35 first. Until it is applied, the keep box answers 「現在還不能保留代碼」 and nothing else changes.
2. **Migration 35 (`class_rooms.keep_until`) is new. Apply it by hand after 34.**
   - It is additive: one column and one partial index.
   - `class_rooms` keeps its RLS (on, no policies).
   - The down file is `migration-35-class-room-keep-down.sql`.
   - It passes `supabase/test/run-redesign-migrations.sh`: up, behaviour, down, then up and down twice.
3. **Choices I made where the spec says nothing.** Each is one line to change:
   - **The tab is still called 課程.** The spec says "one 路線 page", so the page's own title is 路線 and its view switch is 清單 / 路線圖. The tab bar and sidebar still say 課程, because that is what students have learned to tap. If you want the tab renamed too, it is the `/map` label in `components/ui/TabBar.tsx` (twice).
   - **Only quiz rooms can be kept,** not 人生 class rounds. A 人生 round has a seed and teams, and running it again on the same code needs its own design.
   - **A kept room counts toward the limit of 3 open rooms,** even between rounds. Otherwise a teacher could keep any number of codes.
   - **Another round clears the last round's answers.** The host sees the results first, and 用同一組代碼再開一輪 asks before it does anything.
   - **A kept code lasts 120 days** (`KEEP_DAYS`), about a semester from any start date. Closing the room ends the keep.
   - **The board is off until a group's owner turns it on,** for friend and class groups alike. It uses the weekly card's rules from the groups spec:
     - it counts only members who joined before this Monday;
     - it counts only scored stations, three a day at most;
     - it lists a top three only in groups of five or more;
     - a class group's owner (the teacher) is never ranked;
     - a member can opt out of the ranking with the box that was already on the group page. That box now says 本週看板 instead of 每週小卡.

## What changed

### H1: one 路線 page
`/lines` (signed out) and `/map` (the 課程 tab) are now the same page (`components/route/RouteHub.tsx`):
- **The view switch.** 清單 shows the catalogue, or the 課程 board when 人生 is on. 路線圖 (`?view=map`) shows every course as a metro line, one dot per module (`lib/routeMap.ts`, the existing `MetroMap`).
- **The switch is two links,** so it works without script and a view can be shared.
- **轉乘站 sits under both views.** A station unlocks when both of its lines are done. Each one still has its own page at `/transfer/<id>`.
- **`/transfer` is no longer a page.** It sends a signed-in student to `/map#transfer` and anyone else to `/lines#transfer`. The footer link points there, and `/transfer` is gone from `sitemap.xml`.
- **Two fixes found in the screenshots.** In the signed-in frame the board was its own scroll box. Wrapped in the new page, that box collapsed and nothing scrolled, so the page itself is now the one scroller. A small client step brings 轉乘站 into view when the page opens with `#transfer`.
- **No URL changed** that students have saved.

### H2: kept class codes
On `/class/host` (quiz rooms, signed-in hosts):
- **整學期保留這個代碼** is a box under the room code. It is ticked with its date, 保留到 2027/4/5. A kept room stays open until that date however long it sits unused; the 48-hour close (D16) does not apply.
- **保留中的房間** lists the host's kept rooms before a new room is made, each with 打開.
- **用同一組代碼再開一輪** appears when a kept room's round has ended. It asks first, then sets the room back to waiting on the same code and clears the last round's answers.
- **New routes:**
  - `POST /api/class/keep`: `{room_id, keep}`;
  - `POST /api/class/again`: `{room_id}`;
  - `GET /api/class/mine`: the host's kept quiz rooms.
- **Every route needs the room's host.** The database update also checks `kind = 'quiz'`.
- **Before migration 35** the routes answer "unavailable" and the host's room list falls back to what it did before.

### H3: the weekly board in the app (groups spec, Phase 4)
- **For the owner.** 打開每週看板 / 關掉每週看板 is on the group page. Only the owner can switch it; anyone else gets `owner_only`.
- **When it is on, every member sees 本週看板:**
  - the week's dates;
  - 「本週 7 人中 5 人過了至少一站」;
  - from five members up, the top three, each with nickname, stations passed and any 徽章 earned this week (by label);
  - 「另外 N 人本週有進度」;
  - the rule line.
- **What it reads.** The counts come from `score_events` and `student_badges` (migration 30). Without migration 30 the board shows zeros rather than failing.
- **What it never shows.** The response carries only allowed keys: no id, name, school or code (tested).
- **The privacy page says what the board shows,** and that a member can stay off the ranking.

## Migrations, in order
1. `supabase/migration-35-class-room-keep.sql` (down: `migration-35-class-room-keep-down.sql`). Needs 27 (`host_student_id`).

## Screenshots (`master-fix/phase-h/`)
- **路線, signed out:** `lines-list.jpg`, `lines-network.jpg`, `lines-transfer.jpg` (from /transfer).
- **路線, signed in (課程 tab):** `map-list.jpg`, `map-network.jpg`, `map-transfer.jpg` (from /transfer).
- **The board:**
  - `board-member.jpg`: a friend group of seven with the board on;
  - `board-owner.jpg`: the owner's view with the switch.
- **Kept codes:**
  - `kept-list.jpg`: 保留中的房間 on /class/host;
  - `kept-room.jpg`: an open kept room, the box ticked with its date;
  - `kept-finished.jpg`: a finished kept room with 用同一組代碼再開一輪;
  - `kept-again-ask.jpg`: the question before another round.
- **Desktop (1440×900):** `desktop-lines-list.jpg`, `desktop-lines-network.jpg`, `desktop-map-list.jpg`, `desktop-map-network.jpg`, `desktop-board-member.jpg`, `desktop-board-owner.jpg`, `desktop-kept-list.jpg`, `desktop-kept-room.jpg`, `desktop-kept-finished.jpg`.

The nicknames, codes and counts in the shots are throwaway dev-store data.

## Checks
- `tsc` and `eslint`: clean.
- `npm run check`: all tests pass, including the new ones below.
- `check:names`: 0 hits.
- `npm run build`: passes.
- Migration harness: ALL PASS with migration 35 in the cycle.
- New tests: `tests/phaseH.test.ts` (7):
  - the route page and redirect;
  - the network's lines and dots;
  - transfer unlocking;
  - kept-room rules;
  - migration 35;
  - the board's keys;
  - a dev-store flow (`tests/support/phaseHFlow.ts`) covering:
    - the board: off by default, owner only, ranking with six members, a capped event and another week left out, the badge label, opting out, a member who joined this week, off again;
    - kept rooms: only the host, open after 60 idle days, still listed after a round ends, another round on the same code with answers cleared, no keep on a finished or 人生 room, closing ends the keep.
- Updated: `tests/phaseG.test.ts` (/transfer is no longer a page with its own title).

## A 5-minute phone test
1. Open 課程. Tap 路線圖: every course is a line. Tap a dot on the course you are on; it opens that module. Tap 清單 to go back.
2. Scroll down: 轉乘站 are under the list. Open `/transfer` in the address bar; it lands on 轉乘站.
3. As a teacher, open 課堂模式, make a quiz room and tick 整學期保留這個代碼. The date shows. Start and end a round, then tap 用同一組代碼再開一輪 and confirm: the same code, nobody joined.
4. Reload /class/host: the room is under 保留中的房間 with 打開.
5. In a group you own, tap 打開每週看板. On a member's phone the group shows 本週看板. Tick 不要把我的暱稱放上本週看板的排名 there; that member leaves the top three.
