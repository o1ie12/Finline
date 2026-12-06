# Master fix spec, Phase C: the lesson comes after the decision (report)

Branch `fix/phase-c`, stacked on `fix/phase-b` (PR #22). It applies D1, D2, D6 and D9. Written 2026-12-06.

## Read this first
1. **No migration.** The save shape changed: `STATE_VERSION` is now 3. `migrateState` handles 1→2→3, and old saves load (there is a test).
2. **D6 is on the edge of 5 minutes.** The spec asked for a timed length from a real run. I can only drive the browser by script, which clicked through in 11 seconds, and that number means nothing. From the amount of text on each screen, a first-time student needs **about 4 to 5½ minutes**. If the club test puts it over 5, tell me before I try option (c). Details are below.
3. Merge #21 and #22 first. Until then, this PR's diff against `main` includes Phases A and B.

## What changed

### C1: no chapter blocks a month before it starts
- Chapters no longer open at onboarding or at the card. They open when the month ends (`endMonth`), after its summary, so month 0 always finishes before any chapter.
- When a part opens, the home shows an offer card:
  - the line's name;
  - the part's title;
  - what the student just did, for example 「你剛剛選了「599 比較爽」。」;
  - one line on why it matters.

  The buttons are 「搞懂剛剛發生什麼」 and 「先過這個月」. Nothing in the wording blames the choice (a test checks for 你錯了, 太衝動 and 不應該).
- After 先過這個月, the offer stays on the home under the month's next step, and the month goes on.

### C2: the hold
- Each chapter entry carries `openedMonth`, which counts in the stage's own unit:
  - prologue: the month;
  - bridge: the year;
  - adult life: the turn.
- **Prologue and adult life:** a part that has waited 2 months holds the month's end. The summary then shows 「先把「…」這段過完，下個月才會來。」 with 去過這一段. In the month before that, the offer warns 「這個月結束前，先把這段過完。」 Payday and the card are never blocked, only the month's end.
- **Bridge (D9):** a waiting part holds at the next year, as before. The wording says 下一年.
- In adult life, `adultGuard` refuses payday only for a part that has waited 2 turns.

### The parts and the moments they follow

| Part | Station | Opens after | Follows |
|---|---|---|---|
| 消費線 1 | 1 心理站 | month 0 | 手機方案 card |
| 消費線 2 | 2 記帳站 | month 2 | 飲料 card |
| 詐騙線 1 | 11 客服站 | month 3 | 球鞋 card |
| 詐騙線 2 | 10 | month 10 | 日領打工 card |
| 詐騙線 3 | 12 | month 15 | 點數朋友 card |
| 詐騙線 4 | 13 個資站 | bridge year 1 | (地檢署 call) |
| 詐騙線 5 | 9 | bridge year 3 | 穩賺月報酬 5% (bridge year 2) |
| 存錢線 1 | 6 習慣站 | month 4 | 演唱會 card |
| 存錢線 2 | 3 複利站 | month 5 | 紅包 card |
| 報稅線 1 | 21 | the first pay slip, or month 8 | (D2) |
| 職涯線 1 | 39 | month 1 | 打工 card |
| 信用線 1 | 4 | bridge year 1 | bridge year 0 card |

Notes on the table:
- **詐騙線** uses your mapping: 11, 10, 12, 13, 9.
  - 客服站's offer ties the purchase to the call: 「網購之後，最常接到的就是假客服的電話：說你被設成分期，要你去 ATM 解除。」
  - The 穩賺 5% card is bridge year 2's card. It has no path filter, and every bridge year has a card, so the 大學 path and the 工作 path both reach it.
- **報稅線 1 (D2)** opens after the month of the first pay slip for a student who took the job. For everyone else it opens at month 8, worded 「之後打工會用到：…」.
- **學貸線 1 and 租屋線 1** are unchanged. They come with the 大學 path choice.

### C3: units already passed in 課程
- On `/life`, the route now counts a station done in 課程 as a done part, so `/map` and `/life` agree.
- When a part's moment comes and the unit is already done, the offer becomes a recap card:
  - kicker: 「你在課程學過這段」;
  - the moment;
  - the module's one-line subtitle as the lesson;
  - a 繼續 button.

  The chapter page shows the same card if the student opens it from the phone.
- 繼續 posts `{ step: "recap" }`. This step finishes the part with `finishPart`, the same award as a normal finish:
  - the skill +1;
  - the line marked complete and `line_completions` written when it is the last part;
  - the day counted for the streak.

  The server refuses it when the station isn't done.

### C4: D6 for 消費線 1
- `qixin:1` is marked `brief`. In 人生 its unit runs the hook, the concept card and the task, then ends on the score: no list of what went well, no takeaway, no 完整解析 (shot 05).
- 課程 keeps the full ending. Only this one part is brief (a test checks that).

### Tests
- `tests/lifeStory.test.ts` is rewritten for the new opening rule. It covers:
  - month 0 finishing first;
  - each part first seen at the start of the month after its moment;
  - the 2-month hold;
  - D9;
  - the adult guard.
- New `tests/phaseC.test.ts` (7 tests) covers:
  - the offer wording;
  - the hold text;
  - 報稅線 with and without the job;
  - the 詐騙線 mapping and the 5% card on both paths;
  - a version 2 save with an open part loading, migrating and playing;
  - the recap flow on the dev store (`tests/support/recapFlow.ts`): a recap gives the skill, and a part whose unit isn't done can't be recapped;
  - D6.
- `tests/lifeGuest.test.ts` is updated: month 0 shows no chapter, and the chapter appears after the month ends.

## Migrations
None. The save version is 3, migrated when the save is read.

## Checks
These all pass:
- `npx tsc --noEmit`
- `npx eslint .`
- `npm run check` (360 tests, plus the content, contract, contrast and design checks)
- `npm run check:names` (0 hits)
- `npm run build`

## D6: how long 消費線 1 takes
I counted the characters on each screen in a scripted run on the desktop pass. The counts include the buttons and labels around the text.

| Screen | Characters |
|---|---|
| Chapter page with the 3 quick questions | 418 |
| After the questions (the reveal) | +146 |
| Hook | 199 |
| First-time guide (3 screens, shown once per student) | 481 |
| Sorting (8 taps) | 181 |
| Feedback | 194 |
| The choice and its reason | 194 |
| Feedback | 130 |
| End | 53 |

That is about 2,000 characters with 8 sorting taps and 5 other choices. At a high-school reading pace of 400 to 500 characters a minute, plus the taps, it comes to **about 4 to 5½ minutes**. Without the first-time guide it is about 1 minute less. Please time two or three students at the club. If it runs over 5 minutes, tell me before I try option (c).

## Unsure, or for you to decide
- **個資站 for the 地檢署 call.** Station 13's hook is a scam call that knows your full name. That fits, but the station teaches protecting personal data, not spotting someone posing as an official. Impersonating an official is case 2 in the case library. I used 13 as you mapped it.
- **信用線 1 moved** from the start of the bridge to bridge year 1, after year 0's card, so the lesson follows its decision. D1 and D2 don't name this part; tell me if you want it back where it was.
- **What a recap awards.** It gives the finishing award (the skill, and the line on the last part). It does not give the +1 that comes after the quick questions, because no questions are answered and the unit was played outside 人生. A student who recaps the last part of a line gets one skill point less than one who plays it.
- **The prologue hold applies only at the month's end.** Payday and the card always play, with the 「這個月結束前」 warning, so a month never stops halfway.
- **D6 needs the module player.** With `NEXT_PUBLIC_PLAYER=0` the old workspace shows its full ending.

## Screenshots
Phone (390×844) and desktop (1440×900) are in `docs/archive/redesign/master-fix/phase-c/`. Desktop files start with `desktop-`.

| File | Shows |
|---|---|
| 01 | Month 0's summary: no chapter in the way |
| 02 | After the summary: the offer card, 「你剛剛選了「599 比較爽」。」, 搞懂剛剛發生什麼 / 先過這個月 |
| 03 | 先過這個月: the month goes on; the offer stays under it |
| 04 | The chapter page, before the quick questions |
| 05 | D6: the unit ends on the score, then 回到人生 |
| 06 | The part done |
| 07 | Month 2, before its message: 這個月結束前，先把這段過完 |
| 08 | Month 2's summary: 先把「第一個月，自己管錢」這段過完，下個月才會來 |
| 09 | The home while held |
| 10 | A student with 消費線 done in 課程: the route shows it done |
| 11 | That student's month 0 ends: the recap card, 你在課程學過這段 |
| 12 | After 繼續 |

## 5-minute phone test
1. Sign up and start a life. Play month 0 to its summary. No chapter appears before or during it.
2. Tap 下個月. The card names your phone plan and offers 搞懂剛剛發生什麼. Tap 先過這個月: the month goes on, and the offer stays on the home.
3. Play month 1 without doing the chapter. In month 2, before its message, the offer says 這個月結束前，先把這段過完.
4. Finish month 2. The summary says 先把「第一個月，自己管錢」這段過完，下個月才會來 and you can't go on. Tap 去過這一段 and time the unit. It ends on the score, without a review list. Then 下個月 works.
5. With another account, do 消費線's first unit in 課程, then start a life and finish month 0. A recap card appears, not the unit. Tap 繼續: 消費線 shows 1/2 on the route, and 課程 shows the same.
