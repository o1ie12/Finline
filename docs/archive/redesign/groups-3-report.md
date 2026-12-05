# 組隊 Phase 3: groups, the weekly card, the 徽章 share card

Branch `groups/phase-3`, stacked on `groups/phase-2` (PR #18). Date 2026-12-05. There is no board anywhere in the app. Phase 4 (the in-app board) is not started: it waits for the pilot numbers and the owner's OK.

## Migrations to run

Run them in this order on Supabase:

1. **`supabase/migration-30-score-ledger.sql`** (Phase 1), if it isn't applied yet.
2. **`supabase/migration-31-groups.sql`**, which needs migration 29 (the rate-limit counters).

Each has a `-down.sql`. `supabase/test/run-redesign-migrations.sh` applies 21..31 up, down and up again on a throwaway cluster, and gives **ALL PASS**.

**Until 31 is applied, nothing breaks:**
- `/groups` says 「組隊還沒開放」, and the 徽章 shelf still works.
- Every group route answers 404.

## What migration 31 adds

- **`groups`:**
  - columns: `id`, `join_code` (unique, `KPX-482` shape), `name`, `kind` (`class` | `friends`), `owner_student_id`, `max_members` (default 30, check 3..40), `board_enabled` (default false, unused until Phase 4), `created_at`, `archived_at`
  - `owner_student_id` is FK `on delete set null`. A trigger archives the group when its owner is deleted.
- **`group_members`:**
  - PK `(group_id, student_id)`
  - columns: `role` (`owner` | `member` | `removed`), `nickname` (2..12 characters), `joined_at`, `left_at`, `board_opt_out`, `joined_via` (`line` | `ig` | `copy` | `code`)
  - unique `(group_id, lower(nickname))` among active members
  - both FKs are `on delete cascade`
- **`group_create(...)` and `group_join(...)`:** plpgsql, taking advisory locks per student and per group. They enforce the limits in the database, so ten simultaneous joins can't go over them; the harness checks exactly that.
- **Access:** RLS is on with no policies, and execute rights go to `service_role` only.

## Limits

- **Per student:** 1 class group and 2 friend groups. These count only open groups the student hasn't left.
- **Ownership:** at most 3 open groups owned. An archived group frees its slot.
- **Per IP:** 20 wrong 組隊碼 in 15 minutes (`group-miss-ip`) and 120 join attempts an hour (`group-join-ip`). Both use migration 29's counters, not a new table.
  - On the dev store, the limits count in memory, as the class-code limits do.

## Routes

| Route | Who | What |
|---|---|---|
| `/groups` | signed in (signed out → `/signup?next=/groups`) | my groups, join by 組隊碼, open a group (kind + preset name), the 徽章 shelf |
| `/groups/<id>` | members only; everyone else gets 404 | the code, copy link (`via=copy`), LINE share (`via=line`), copy for IG (`via=ig`), members by nickname, change nickname, stay off the weekly card's ranking, leave. Owner: change the code, remove a member, close the group |
| `/join/<code>?via=` | anyone; the only page for non-members | group name, kind, member count. Signed out → sign-up, then back here. A member → sent to the group |
| `GET/POST /api/groups` | signed in | list, create |
| `POST /api/groups/join` | signed in | join by code |
| `GET/POST /api/groups/<id>` | members only, else 404 | view; leave, reroll, rotate, remove, archive |

**Membership check.** Every `/groups/<id>` page and API handler goes through `requireGroupMember` (`lib/groups/server.ts`) first. It returns null for:
- no student
- a bad id or a missing group
- an archived group
- a non-member

The route then answers 404. A test reads every handler's source and fails if one doesn't call it.

**Settings:** a new row, 「組隊與徽章」, links to `/groups`. Nothing else on the 人生 home or the tabs changed.

## 組隊碼 and the login code

- **The warning on every join form and on the group page:** 「這是組隊碼，不是你的登入碼。登入碼不要給任何人。」
- **`readJoinCode`** accepts `kpx482`, `KPX 482` and `KPX-482`.
- **Anything shaped like an access code** (6 characters from the access-code alphabet) is refused with that same line, in three places: in the browser (the field is also cleared), in `POST /api/groups/join`, and on `/join/<code>`. It is never looked up, counted or logged.
- **Codes use no I or O**, so they can be read aloud in class.

## Nicknames

A nickname is 形容詞 + 動物, assigned by the server. There's no free text. 「換一個暱稱」 rerolls for free, and a nickname is per group.

- **Adjectives (22):** 安靜 勇敢 認真 好奇 開朗 沉穩 溫和 熱心 專注 自在 悠閒 謹慎 果斷 樂觀 耐心 友善 細心 爽朗 踏實 從容 堅定 活潑
- **Animals (20):** 石虎 穿山甲 帝雉 山羌 藍鵲 綠繡眼 雲雀 飛魚 水獺 梅花鹿 海豚 鯨魚 企鵝 貓頭鷹 刺蝟 浣熊 熊貓 狐獴 翠鳥 雲豹
- **440 combinations.** A test checks every one against the banned parts:
  - body, weight, looks: 胖 瘦 肥 醜 美 帥 矮 高 壯 腿 臉 胸 毛
  - intelligence: 笨 蠢 傻 呆 聰明 智 憨 廢
  - family: 爸 媽 爹 娘 兒 孫 爺 奶
  - insults: 豬 狗 雞 鴨 龜 猴 驢 鼠 蛇 蟲 屎 賤 騷 色 死 殺 魯 宅
  - skin colour, money, losing: 黑 白 錢 窮 富 輸 懶 慢
- **Left out by hand:** animals that are also insults or teases (河馬, 樹懶), and colour adjectives.

Group names were presets at first. Since 2026-12-05 the owner types one, up to 12 characters (`cleanGroupName` in `lib/groups/rules.ts`). It is width-folded and stripped of invisible characters, and links, @handles, runs of 4+ digits and crude words (`GROUP_NAME_BANNED`) are refused. The form says not to use a school or real name. The old presets are now suggestions under the box:
- class: 全班一起 / 同班組隊 / 班上的理財隊 / 週會小隊
- friends: 放學後 / 午休小組 / 週末練功 / 一起存錢 / 錢途小隊 / 通勤小隊

## What a group shows

- **Nicknames, 你, 開團, the member count, the group's preset name and its code.**
- **Never:** a name, school, grade, access code, money, pre/post scores, a wrong answer, or anything from the 人生 save.
- **Every response is built from three pure functions** in `lib/groups/rules.ts`: `viewOfGroup`, `listItemOf` and `previewOf`. Tests hold every key to `ALLOWED_RESPONSE_KEYS` and check that no student id, name, school or access code appears in the JSON, both from the pure shapes and on the real dev-store flow.

## The weekly card (local)

```bash
npm run board:card -- --group KPX-482 --week 2027-01-04
npm run board:card -- --group KPX-482 --week 2027-01-04 --plain
```

- **`--week`** is the Taipei Monday. Output goes to `board-cards/` (git-ignored): `<code>-<week>-line.png` (1080×1080) and `-ig.png` (1080×1920).
- **Rendering:** the same Playwright screenshot approach as `render-share-images.mjs`, on installed Chrome (`channel: "chrome"`).
- **Reads with the service-role key.** It never reads `students`. Its columns are listed in `COLUMNS` and tested:
  - `groups`: id, name, kind, archived_at
  - `group_members`: student_id, nickname, role, joined_at, left_at, board_opt_out
  - `score_events`: student_id, filtered to counted station clears in that week
  - `student_badges`: student_id, badge_id, filtered to that week

**Rules (`lib/groups/card.ts`, tested):**
- **Who counts:** members still in the group, not removed, who joined before Monday 00:00 Taipei.
- **The goal line is on top and set larger than any ranking row.**
  - 5 or more counted members: 「本週 6 人中 4 人過了至少一站」
  - Fewer: 「本週達標」 when at least half cleared a station, else 「本週還差一點」
- **Ranking**, only with 5 or more counted members:
  - places 1–3 by counted clears; ties share a place (1, 1, 3), capped at 6 rows
  - each row shows the nickname, the clears and this week's 徽章 as small medals
  - opted-out members and a class group's owner are never ranked
- **「另外 N 人本週有進度」** counts everyone else with at least one clear, opted-out members included, without naming them.
- **Never on the card:** money, pre/post, failures.
- **`--plain`** (the control card) shows only the name, the week and 「這週也來過一站吧」.

## 徽章 share card (in the app)

**Where:** `/groups` shows the 徽章 the student has earned (`student_badges`, Phase 1). Each has a line for its moment, read from the student's own 人生 story:
- 不上鉤: 「17 歲，拒絕了日領 3,000 的打字工作」, only from a refusing choice
- 開始定期定額: 「23 歲，開始每個月定期定額」
- 零卡債: the first payoff after revolving
- When the life was started over and the moment is gone, the line falls back to the badge's own description.

**The card:** 「做成分享圖」 opens a sheet with a 1080×1080 card, drawn in the browser:
- the character (the drawn SVG; the Rive canvas isn't used, so there's no cross-origin taint)
- the 徽章
- the moment
- 錢途 Finline

Colours come from the page's CSS variables. **Nothing is shared without a tap:** 分享 uses the phone's share sheet when it accepts files; otherwise, and with 存下圖片, the PNG is downloaded. No name, money or score is on the card.

## Follow-up fixes (same PR)

**1. 「你拿到徽章」 notice on the 人生 home.**
- **When it appears:** when `persist()` records a new 徽章, the phone feed on the home shows 「你拿到徽章：<名稱>」 with the badge's moment line. It uses the feed's own `PhoneNotice` component (app tile 學校, from 錢途). Badge notices go first, and the phone still shows at most three notices.
- **Tapping it** opens the same share sheet as the shelf (`BadgeShareSheet`). Sharing still needs its own tap.
- **Opening it marks it seen** through `POST /api/badges/seen`, which sets `student_badges.seen_at`, so it never shows again:
  - not after a reload
  - not after a life reset, because the mark lives outside the save
  - not when the new life earns the same 徽章, because the badge row already exists
- **Until it's opened**, it shows on every load of the home and after every action on it. `/api/life/action` now returns `badges` with the view.
- **No notice, and no error,** for a guest, without migration 30 or the `seen_at` column, or when the ledger write failed (no row means no notice).
- **The column is added in migration 31**, so the run order stays 30 then 31. When `seen_at` is first added, every badge already there (migration 30's backfill) is marked seen, so nobody gets a notice for an old achievement. A rerun of 31 never marks a new notice seen; the harness checks both. The down file drops the column.

**2. Removing a member.**
- **On `/groups/<id>`,** the owner's 移除 opens an inline confirm on the member's row: 「移除後，這個人不能再用組隊碼加回來。」, then 確定移除「暱稱」 or 取消. There's no browser `confirm()`, and removal is no longer in the alert dialog.
- **A removed student who opens the join link** sees 「你已被移出這個隊伍」 instead of the join button, and the join API answers with the same line.

**Checked in a browser** (local dev store, `NEXT_PUBLIC_LIFE_MAIN=1`):
- the notice showed in the phone feed and opened the share card
- after a reload it was gone
- the inline confirm showed the line and removed the member
- the removed student's join link showed 「你已被移出這個隊伍」

## Decisions made while building (owner may overrule)

1. **The owner can't leave, only close the group.** A group never loses its owner.
2. **A removed member can't rejoin with the code.** A member who left can.
3. **A closed group 404s for everyone**, its code stops working, and it frees the owner's slot.
4. **Rotating the code kills the old code and links;** members stay.
5. **Under 5 members, 達標 = at least half cleared at least one station.** The spec didn't define it.
6. **The ranking caps at 6 rows** even when ties at place 1–3 would list more. The rest count in 「另外 N 人」.
7. **The join IP limits reuse migration 29's counters** rather than a new table.
8. **The 徽章 shelf lives on `/groups`**, reached from 設定. The 人生 home is untouched because of the design freeze.
9. **The share card draws the SVG character, not the Rive one.** The Rive canvas can't be exported reliably.

## Checks

- **All pass:**
  - `npm run check`: 321/321 tests, contrast and design-static clean, with `components/groups` added to the design-static folders
  - `npx tsc --noEmit` and `npx eslint .`: clean
  - `npm run build` (with `NEXT_PUBLIC_LIFE_MAIN=1`): passes, and lists `/groups`, `/groups/[id]`, `/join/[code]` and the three API routes
  - `check:names`: 0 hits
  - The build ran before three small final edits (a status code in the group route, the 404 handling on the group page, the card's CSS); tsc, eslint and the tests ran after them.
- **The weekly card was rendered once with sample data** (1080×1080, 1080×1920, `--plain`) to check the layout: the goal line is above and larger than the ranking, the 站 column stays aligned, and the medals read 拒 投 存 債 畢 通.
- **`tests/groups.test.ts` (21 tests, including the badge-notice flow and the removal checks):**
  - the 組隊碼 format and reading, and the login-code refusal
  - `via` parsing and the LINE share URL
  - preset names
  - the banned-word test over all 440 nicknames
  - nickname reroll
  - response shapes
  - a source check that every group route calls `requireGroupMember` and answers 404, and that the join route and page read the code before looking anything up
  - card rules: who counts, the goal line, ties, opt-outs, class owners, under 5, the 6-row cap, `--plain`, the goal size, escaping
  - the card script's columns
  - badge moments
  - **The dev-store flow** (`tests/support/groupsFlow.ts`, run in a child process with its own throwaway store):
    - create with preset names only; the friends, class and owned limits
    - join with `via` recorded, and `already`
    - every owner-only action refused to a member
    - reroll, opt out and back in, rotate (the old code dies), remove (no rejoin), leave (rejoin allowed), archive (404 for all, the slot freed)
    - the 20-miss and 120-join IP limits
    - shapes on real rows
- **SQL harness (migration 31):**
  - the limits, code taken, nickname taken, rejoin, removed, full, the owned limit
  - 10 simultaneous joins into a 3-member group give exactly 3
  - owner deletion archives the group, an archived group refuses joins and frees its slot
  - grants

## Five-minute test (after applying 31)

1. Sign in as student A. 設定 → 組隊與徽章 → 開一個組隊: 朋友, 放學後. The group page shows the code and A's nickname.
2. 複製連結. In a private window, open it: the name and 「1 人」 show, with no nickname. 登入或註冊後加入 → sign up as B → back on the join page → 加入. B lands in the group and sees both nicknames.
3. On `/groups`, B types A's **access code** into 用組隊碼加入. It is refused with the warning, and the field clears.
4. As A: 換新的組隊碼. The old link now 404s.
5. As A: 移除 B (the inline confirm shows 「移除後，這個人不能再用組隊碼加回來。」). B's `/groups/<id>` now 404s, and B's join link shows 「你已被移出這個隊伍」.
6. As A: 關閉這個組隊. The group is gone from `/groups`.
7. Locally, with `.env.local` pointing at the database: `npm run board:card -- --group <code> --week <Monday>` and `--plain`. Open the PNGs in `board-cards/`, then delete them.

## Not done here

- **Phase 4 (the in-app weekly board)** and `board_enabled`. The opt-out switch on the group page already applies to the weekly card, and Phase 4 would use the same column. Phase 4 needs the pilot numbers and the owner's OK.
- **Class-mode integration** (a teacher's group linked to a class room): not in the spec for this phase.
