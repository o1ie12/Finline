# Plan: the first ten minutes of 人生

Phase 0 of the "fix the first ten minutes" build. No code in this phase. It covers what blocks a new student today, the moment each chapter part should follow, how a guest plays two months before signing up, and how the pre/post change affects results already stored. Section 5 lists the decisions I need from you before Phase 1.

Read for this: `lib/lifeGame/story.ts`, `chapters.ts`, `prologueCards.ts`, `lifeServer.ts`, `lifeCore.ts`, `server.ts`, `app/(app)/(tabs)/life/page.tsx`, `app/(app)/life/start/page.tsx`, `app/(app)/life/chapter/[key]/page.tsx`, `app/api/life/chapter/[key]/route.ts`, `components/life/LifeStart.tsx`, `components/life/LifeChapter.tsx`, `components/player/GuestSync.tsx`, `lib/tasks/check.ts` (`isOpenLesson`), `app/api/line-test/route.ts`, `components/PrePostTest.tsx`, `lib/prePostQuestions.ts`, `lib/ledger/rules.ts`, `lib/curriculum.ts` (unit lengths).

A note on month numbers. The engine counts prologue months from 0 (`prologue.month`), and month 0 is September of 高二. In this plan **month 0 = the student's first month**, and the spec's "month 1" and "month 2" are engine months 0 and 1.

## 1. Every prologue chapter part, when it opens, what blocks

The rule in `story.ts` today:

- `openChapters` opens a part once its trigger month is reached. A part with `after: "card"` opens only once that month's card has been answered.
- `prologueAction` refuses every month action (payday, card, end of month) with `chapter_waiting` while any prologue part is open and not done (`story.ts:453`).
- The month cannot move until the chapter has been played.

| Part | Station (unit) | Opens (engine month, calendar) | Trigger | What it blocks today |
|---|---|---|---|---|
| `qixin:1` | 1 心理站, 6 min | month 0, Sep 高二, **at onboarding** | `month: 0`, no `after` | The whole first month. Onboarding opens it, and payday is refused until it is done. This is the 10-minute wall. |
| `qixin:2` | 2 記帳站, 14 min | month 2, Nov | after the card (飲料) | That month's end, and every month after |
| `zhapian:1` | 9 假投資站, 9 min | month 3, Dec | after the card (半價球鞋) | Month 3's end onward |
| `cunqian:1` | 3 複利站, 11 min | month 4, Jan | after the card (演唱會) | Month 4's end onward |
| `cunqian:2` | 6 習慣站, 10 min | month 8, May | at the month's start, no card | Month 8's payday onward |
| `baoshui:1` | 21 憑單站, 6 min | month 8, May | at the month's start | Month 8's payday onward (opens together with `cunqian:2`) |
| `zhiya:1` | 39 興趣站, 6 min | month 9, Jun | at the month's start | Month 9's payday onward |
| `zhapian:2` | 10 人頭站, 8 min | month 10, Jul 高三 | after the card (日領 3,000) | Month 10's end onward |
| `zhapian:3` | 11 客服站, 9 min | month 15, Dec | after the card (好友新帳號) | Month 15's end onward |

Unit lengths are the module minutes from `courseOutline` (`lib/stationFacts.ts`). They don't include the 3 quick questions before (the line's first part) or after (its last part).

Bridge and adult parts follow the same pattern:

- A bridge part blocks `bridgeYear` (`story.ts:625`).
- A waiting adult part holds the next adult payday (`adultGuard` in `lifeCore.ts`), except the optional 創業線.

Phase 2 changes the prologue and bridge holds. The same 2-month rule would apply to the adult guard (a month is a turn there).

Two more things block today:

- **A part whose earlier part isn't done never opens.** `openChapters` skips part N until part N−1 has an entry, so a later part opens only after the earlier one has opened.
- **Missed prologue moments are skipped.** A prologue part that was never opened before the bridge is not offered later. It stays in 練習 and 課程.

## 2. The moment each part follows (Phase 2)

Phase 2 rule: the student makes the month's choice, sees the result and the month summary, and then the chapter is offered at the end of that summary.

The month cards are in `prologueCards.ts`:

| Month | Card |
|---|---|
| 0 | `phonePlan` |
| 1 | `partTimeOffer` |
| 2 | `drinks` |
| 3 | `sneakers` |
| 4 | `concert` |
| 5 | `redEnvelope` |
| 6 | `friendLoan` |
| 7 | `gameTopUp` |
| 8 | `classTrip` |
| 10 | `dailyPayJob` |
| 13 | `laptop` |
| 15 | `pointsFriend` |
| 17 | `redEnvelope2` |
| 20 | `gradTrip` |

Months 9, 11, 12, 14, 16, 18, 19 and 21 have no card.

| Part | Follows (proposed) | Why | Fit |
|---|---|---|---|
| `qixin:1` 心理站 | Month 0: the allowance, the save-first choice and the `phonePlan` card (399 or 599). Offered at the end of month 0's summary. | The unit is 「特價的陷阱 / 需要還是想要」, and the card is the first want-versus-need choice with their own money. Matches the spec's example. | Good |
| `qixin:2` 記帳站 | Month 2: `drinks` (一杯 60，大家每天去). Unchanged. | The unit's hook is literally 「每天多加一杯 NT$60 的飲料，一個月是多少？」 | Good |
| `zhapian:1` 假投資站 | Month 3: `sneakers` (fake shop, pay first) | **Mismatch.** The moment is a fake online shop. The unit is about 投資老師 groups. The prologue has no fake-investment moment, but the bridge has one (year 2, 「穩賺月報酬 5%」). | **Flag**, see 5.1 |
| `zhapian:2` 人頭站 | Month 10: `dailyPayJob` (日領 3,000, pay a deposit first) | The unit covers 車手 and 人頭 jobs. It's close to a job scam, not exact. | Fair |
| `zhapian:3` 客服站 | Month 15: `pointsFriend` (a friend's new account wants game points) | **Mismatch.** 客服站 is the fake customer-service call. **交友站 (station 12)** is literally 「案件六：好朋友借點數」, but it is assigned to `zhapian:4` (bridge year 1, a 地檢署 call). | **Flag**, see 5.1 |
| `cunqian:1` 複利站 | Month 4: `concert` (2,800, buy now or save up) | **Mismatch.** The part's lead is 「訂一個存錢目標」, but station 3 is compound interest and the 72 rule. Station 6 習慣站 is the one with SMART goals. | **Flag**, see 5.1 (swap 3 and 6) |
| `cunqian:2` 習慣站 | Month 8 (no card). Proposed: after `redEnvelope` (month 5, 6,000 to save or spend), or month 8's summary. | **Mismatch.** The lead is 「錢放著會長大嗎」, which is station 3 (compound). After the swap, station 3 follows 紅包: what 6,000 left in the bank becomes. | **Flag**, see 5.1 |
| `baoshui:1` 憑單站 | Month 8 (May, 報稅季, no card) | **No moment.** It only means something to a student who took the weekend job (`partTimeOffer`, month 1). The others have no 扣繳憑單. | **Flag**, see 5.2 |
| `zhiya:1` 興趣站 | Month 9 (June, no card) | **No moment.** The nearest is `partTimeOffer` (month 1, work or study). Finishing `zhiya:1` also gives the summer job more hours in months 10 and 11 (`summerJob` in `lifeServer.ts`), so moving it changes pay. | **Flag**, see 5.2 |

Under the Phase 2 rule, each part is offered at the end of the summary of the month it follows. That month's choices are already made by then.

## 3. A guest plays months 0 and 1 before signing up (Phase 1)

### Today

`/life/start` for a guest:

1. character, then school
2. both are kept in `localStorage` (`finline:life:guest`, `LifeStart.tsx`)
3. the guest is sent to `/line/qixin/station/1?life=qixin:1`
   - that is the open lesson, `isOpenLesson`: the first station of a line
   - it's scored on the server with nothing stored, and the answers wait in `finline:guest:pending`
4. after signup, the signed-in `LifeStart` posts the avatar, the `onboard` action and the pending station answers (`guest: true`)

`/life` redirects a guest to `/life/start`. A guest never sees the room, the phone or a choice.

### Proposal: the browser keeps choices, never state

1. **A guest life is a list of story actions.** For example: `onboard{school}`, `payday{save}`, `card{option}`, `endMonth`, and so on.
   - The browser keeps only that list, in a small cookie `fs_guest_life` (at most about 10 actions, under 1 KB). The avatar stays in the cookie too, or in `finline:life:guest` as now.
   - Being a cookie, the server can render `/life` for a guest, and the signup and Google callbacks can read it without the browser sending anything special.
   - It needs no signature, because it is never trusted. See step 3.
2. **The server plays it.** A guest's `/life`, and a new `POST /api/life/guest` (one more action), rebuild the life every time: `newStory()`, then `applyStoryAction` on each listed action.
   - The page renders from that rebuild, with the same `LifeHome` and month components and `guest: true`: no streak, no 徽章, no groups.
   - The new action is accepted only if the engine accepts it, and the list is capped at the end of month 1 (`prologue.month <= 1`, or 2 after the last `endMonth`).
   - Nothing is written to the database for a guest.
3. **Signup carries it over by re-running, not copying.**
   - On the first signed-in load of `/life` (this covers access-code and Google signup alike), if the save is not onboarded and `fs_guest_life` is present, the server replays the list into the student's new save, persists it once and clears the cookie.
   - Any action the engine refuses rejects the whole list. The student then starts at month 0 with their character and school kept, which is how a hand-edited cookie is turned away.
   - No `LifeState` from the browser is read, ever.
4. **The seed.** The spec says to re-run "from the same seed". Months 0 and 1 make no seeded draws.
   - The only prologue draw is `friendRepay`, after a loan, and the earliest loan card is month 6.
   - So the replay gives the same result whatever the seed. The new account keeps its own `newSeed()`, which later months and the quick questions use.
   - A test will pin this: the same list replayed with two seeds gives the same story.
   - If guest play ever reaches a month with a draw, the guest would need a server-issued seed in a signed cookie. Not needed for two months.
5. **No 徽章 or ledger for guests.**
   - Guests write nothing, so they earn nothing.
   - The one replay at signup goes through `persist()`, which awards 徽章 from new milestones (`gainedBadges`, `server.ts:162`). Months 0 and 1 cannot reach a badge milestone: `scamRefused` is month 3 at the earliest, and `firstPay` is not a badge.
   - I'll still make the replay persist skip the badge hook, and a test checks no `score_events` or `student_badges` row comes from it.
   - The first 徽章 can be earned after signup, as the spec says.
6. **The sign-up prompt.** After month 1's summary, or when a chapter is offered, whichever comes first:
   - It shows 「存下這個人生，下次接著過」 with the existing nickname and 代碼 signup.
   - Skipping keeps playing on this device only, up to the guest cap. The cap is reached at the end of month 1.
   - With the Phase 2 mapping, `qixin:1` is offered at the end of month 0, which would cut a guest to one month. See 5.3.
7. **The old guest station path** (play `qixin` station 1 as a guest, `finline:guest:pending`) stays for the 課程 open lessons, which use it. It's no longer the 人生 start.

## 4. Pre/post results today, and what Phase 3 does to comparisons

### What is stored

`line_tests` (migrations 19 and 28) has one row per attempt: `student_id`, `line_slug`, `phase` (pre or post), `score`, `total`, `bank_version`, `context` (`course` | `life` | `practice`), `created_at`.

- **人生 rows (`context = 'life'`).**
  - 3 questions drawn per save (`quickQuestions(seed, slug)`), so `total = 3`.
  - The pre is answered on the line's **first part** and the post on its **last part**, often months later in the game.
  - The same 3 questions are asked both times.
  - After the pre, `POST /api/life/chapter/<key>` returns `reveal` (each question's right answer and explanation), and the screen shows them.
  - So a 人生 post score is partly recall of answers the student was shown.
- **課程 rows (`context = 'course'`).**
  - The whole bank: `total` is 7 to 10, so 人生 and 課程 rows can never be compared (`comparablePrePost` checks both version and total).
  - `PrePostTest.tsx` gets each question's `answer` and `explain` as page props. The answers are in the page **before** the student answers, and they are shown after the pre is sent.
  - The post asks the same bank.
- **Versions now:**

| Line | `bank_version` |
|---|---|
| zhiya | 2 |
| qixin | 3 |
| cunqian | 2 |
| xinyong | 3 |
| touzi | 2 |
| zhapian | 2 |
| xuedai | 2 |
| baoshui | 3 |
| zuwu | 2 |
| baoxian | 2 |
| chuangye | 2 |
| caiwujuece | 2 |

  Rows from before migration 19 count as 1.

I haven't queried production, and won't. This counts what exists, by context, line, version and phase:

```sql
select context, line_slug, bank_version, phase, count(*)
from public.line_tests
group by 1, 2, 3, 4
order by 1, 2, 3, 4;
```

### What Phase 3 changes

1. **The pre stops revealing answers.** This changes what a 人生 pre-to-post gain means for **every** line, not only lines whose questions are rewritten.
   - If only the rewritten lines get a new `bank_version`, a student who did the pre before the change (answers shown) and the post after (answers not shown) would be compared as if nothing had changed.
   - I recommend bumping **every** line's `bank_version` in Phase 3, with a note in `PRE_POST_BANK_VERSION`'s comment.
   - Then old and new results are never compared, and no migration is needed. See 5.5.
2. **Rewritten questions** (plain words for options like 損失規避 and 即時滿足) get a bump either way, as the spec says. Each changed question will be listed old and new in the Phase 3 report.
3. **Students mid-chapter at release** (pre done, post not yet): their pre has the old version, so their post won't pair with it. They get no before/after on that line. Every new chapter afterwards pairs normally. I think that is right, because their pre was taken with answers shown.
4. **The 課程 pre/post** has the same reveal, and the answers sit in the page before answering. Phase 3 as written is about the chapter screen. See 5.4.

## 5. Decisions I need from you

1. **Re-point three zhapian and cunqian parts to the units that match their moments?**
   - `cunqian:1` → station 6 習慣站 (goals) after 演唱會.
   - `cunqian:2` → station 3 複利站 after 紅包 (month 5) or in month 8.
   - `zhapian:3` → station 12 交友站 (好朋友借點數).
   - `zhapian:4` (the bridge's 地檢署 call) → station 11 or 13.
   - `zhapian:1` after the fake sneaker shop: 假投資站 doesn't fit. Options: (a) play station 11 客服站, which covers fake shop orders, at month 3, and move 假投資 to the bridge's 「穩賺 5%」 card (year 2); or (b) keep it.
   - Saves track done parts by key and done units by station number. Parts already done stay done. A part that is open now would show its new unit.
   - **My recommendation:** yes to all, with (a) for `zhapian:1`.
2. **The two parts with no moment.**
   - `baoshui:1`: offer it after the first payday with a pay slip, which only happens for students who took the job (month 2 at the earliest). For students without the job, keep it at month 8's summary, worded 「之後打工會用到」.
   - `zhiya:1`: offer it after `partTimeOffer` (month 1). That also lets its summer-job hours count in months 10 and 11.
   - The other option is to keep both at a fixed month's summary, as now, just not blocking.
   - **My recommendation:** move both as described above.
3. **Guest length versus the first chapter.**
   - With `qixin:1` after month 0, "whichever comes first" ends a guest's play after one month.
   - Options: (a) for a guest, show the chapter card at the end of month 0 as 「存下這個人生之後開始」, let them play month 1, and ask them to sign up after month 1's summary; or (b) stop at month 0 with the sign-up prompt.
   - **My recommendation:** (a). Two months of life before any ask, and the chapter is waiting for them right after sign-up.
4. **Phase 3 scope: the 課程 pre/post too?** `PrePostTest.tsx` sends the answers to the browser before the student answers and shows them after the pre. Should Phase 3 fix it the same way (answers only after the post, and none in the page before)? **My recommendation:** yes. Otherwise the 課程 numbers have the same problem.
5. **Bump `bank_version` for every line in Phase 3**, not just the rewritten ones (reason in section 4). **My recommendation:** yes.
6. **The first chapter under 5 minutes.**
   - `qixin:1` is 心理站, listed at 6 minutes (4 items, 2 scored questions), plus 3 quick questions before.
   - No prologue unit is under 5 minutes as listed: the shortest are 6 (憑單站, 興趣站).
   - Options:
     - (a) in 人生, play 心理站's hook, its two concept cards and the task, and skip the closing review card. About 4 to 5 minutes, and 課程 keeps the full unit.
     - (b) split 心理站 into two 人生 parts.
     - (c) move the 3 pre questions into the month's flow as the student's phone poll, so they don't add to the chapter.
   - **My recommendation:** (a), with (c) if (a) still runs over in testing.
7. **Where the quick questions sit.**
   - Today, "before" is on a line's first part and "after" is on its last part. For 消費線 that is months 0 and 2. For 詐騙線 it is month 3 and the adult stage, years later in the game.
   - The spec describes "3 before, the station, 3 after" on the chapter screen.
   - Keep the before and after spanning the whole line, or ask before and after **each part**? Per part is easier to read as progress, but it measures one unit, not the line.
   - **My recommendation:** keep it spanning the line, with the before shown one tap at a time on the first part.
8. **An existing account signing in on a device that has a guest life:** keep the account's life and drop the guest one (my recommendation), or ask the student which to keep?
9. **The 2-month hold in the bridge.**
   - A bridge "month" is a whole year. Should a waiting bridge part hold the next bridge year straight away, as today, or after two bridge years? **My recommendation:** hold at the next year.
   - Either way, Phase 2 adds `openedMonth` to each chapter entry. That means `STATE_VERSION` 3, with `migrateState` setting `openedMonth` to the save's current month for parts already open, so they also get two months from the release.
