# Finline 人生: plan (Phase 0)

Audit of `origin/main` at `c799d18` (2026-11-27), written 2026-12-03. No app
code changed in this phase. Every claim below points at a file; where I could
not check something, it says so.

Read with: `CLAUDE.md`, `docs/database.md`, `supabase/README.md`,
`lib/lifeGame/`, `lib/tasks/`, `content/lines/`.

**The short version**

- The engine can carry this. It is pure, seeded and server-run, and it books
  every balance change twice. A prologue, chapters and 「如果當初」 all fit as
  extensions. The one structural change is `STATE_VERSION` 1 → 2 with a
  migrate step before parsing, because the schema pins `version`,
  `startCalendarMonth` and the start age as literals (§2).
- Every line is 30 to 53 minutes as a course. A chapter is 5 to 15. So 11 of
  the 12 lines become 2 to 4 parts spread over months (§3).
- Five things in the current code conflict with this build, and you need to
  rule on them. The biggest is **RULE 6**: a test forbids any avatar state
  tied to money or progress. That rules out work clothes after the first job,
  milestone cosmetics and a home that changes with your choices (§7, D1).
- No open-licensed kit has Taiwanese rooms. Characters are solved. Rooms are
  not (§4, D3).
- `POST /api/line-test` trusts the score the browser sends. It has to move to
  the server before chapters use it (§5).

---

## 1. Branches

`git cherry origin/main <branch>` for every local and remote branch:

| Branch | Holds work not on `main`? | Matters for this build? |
|---|---|---|
| `feat/teachers`, `feat/product`, `feat/spec-v2`, `feat/design-e`, `feat/flow-v2`, `feat/first-run-tour`, `fix/playtest-05`, `fix/pre-share`, `chore/public-cleanup`, `chore/unslop`, `content/p0-measurement-integrity`, `feature/gamification-passport`, `feature/google-sign-in`, `redesign/qidian-platform`, and the September pitch branch (its name includes a partner's, so it's not written here) | No. Every patch is on `main`. | No. Safe to delete when you want (yours to decide; nothing deleted). |
| `redesign/finline-life` | 27 commits, but its tree equals `326df7a`, the squash that shipped them. | No. Never push it (it names partners in early commits). |
| `feature/credit-card-simulation` (2026-09-20) | One commit not on `main`: `08aa287` "Add Phase 0 repo discovery audit", a doc. The other four were rebased in. | No. |
| `feature/dashboard-ab-test` (2026-08-07) | 4 commits: a map-vs-card-grid A/B screen and a `seen_ab_dashboard_test` column. | No. Superseded by every redesign since. |

Two things the build prompt refers to are **not in the repo, any branch, or
`~/Downloads/Finline`**: the Dec 1 plan doc (`Finline 3-Tab Rebuild: Build
Plan`) and the "pilot kit" (persistent classes and class reports). I have not
read either. This plan does not depend on them, but see D11.

Your local `main` is 136 commits behind `origin/main`. I worked from
`origin/main` in a separate worktree and did not touch your local branch.

## 2. The engine today, and what changes

### How it works (`lib/lifeGame/`)

- **State.** `LifeStateSchema` (`types.ts`) is one zod object, checked on every
  read and write. `version: z.literal(1)`, `startCalendarMonth: z.literal(7)`,
  `ageMonths` starts at `22 * 12` (`constants.ts`). Money is whole NT$.
- **Turn = one month**, in phases: `payday → saveFirst → bills → lifestyle →
  actions → event → (ledger every 3rd month) → next turn`. One `Action` per
  phase (`ActionSchema`). `applyAction` clones, applies and re-parses
  (`engine.ts`).
- **Two identities.** Every balance change goes through helpers that book both
  the net-worth identity (`pending.flows`) and the cash ledger the student
  fills in (`pending.ledger`). `tests/lifeGame.test.ts` holds both.
- **Randomness.** `rng.ts`: `streamFor(seed, turn, label)`. Each event has its
  own stream, so adding an event never shifts another's draws. Same state and
  same actions give the same month every time. This makes 「如果當初」 cheap
  and honest (see below).
- **Prices.** Real 0050/0056 monthly closes from `SEED_ROWS`, wrapped with
  continuity scaling (`prices.ts`).
- **Pay slip.** `payroll.ts` `payslipFor(gross, pensionRate)`: 勞保 on the
  insured salary (floor 最低工資, cap 45,800), 健保 on gross, 勞退自提 0–6%. No
  tax is withheld. A May `tax_notice` event bills last year's tax through
  `lib/sims/taxFiling.ts`.
- **Unlocks.** `unlocks.ts` `LINE_UNLOCKS`: each completed line unlocks
  *moves* (存定存, 信用卡, ETF …). They are derived from completions on every
  load (`syncWithContext`) and never stored as truth.
- **What the browser sees.** `publicState()` strips the seed, hidden receivable
  rolls, the guarantee roll and the friend-loan clue count. `turnView()` adds
  computed numbers. `api.ts` refuses any body with a key like `cash`,
  `balance`, `score` or `seed`.
- **Saves.** `life_game_saves`, one solo row per student plus one per class
  team; `updated_at` is the concurrency token (`server.ts` `persist`).
- **Class life rooms.** `class.ts`: teams share the room's seed and a *neutral*
  context (no completions, no profile), ranked by 財務健康分, never by net worth.
- **Context from outside the save.** `gameContextFor()` reads line
  completions, the profile (`careerPathId`, `monthlyIncome`, `creditRecord`)
  and the latest 學貸線 run's monthly repayment.

### What has to change (extend, not rewrite)

1. **`STATE_VERSION` 2 with `migrateState(raw)` run before the schema.** The
   literals above make any new start point a parse failure. v1 saves become
   `stage: "adult"` with empty chapter, cosmetic and what-if fields, at their
   current turn. Tests: every v1 fixture migrates, re-parses, and plays a turn
   with both identities intact.
2. **Life stages.** New `stage: "prologue" | "bridge" | "adult"`, a start
   month field instead of the literal 7, and `school: { track: "general" |
   "vocational", dept?: string }` from first run. Prologue starts in September
   of 高二 at 16.
3. **Prologue income.** `job` gains `kind: "partTime" | "fullTime"` and an
   hourly rate and hours for part-time. `payday` adds an allowance line. Bills
   get a prologue sheet (phone plan, transport, food out); no rent.
4. **The bridge, 18 to 22.** I recommend yearly cards: each year is one choice
   plus a summary, and the engine runs the 12 months underneath with the
   existing `runAutopilot` (it already exists for 快轉一年). Chapters that
   belong in those years (學貸, 租屋 for a dorm or 雅房, 信用) stop the
   autopilot at their month. See D4.
5. **The pay slip as a moment.** `payslipFor` stays the one calculator. Add
   `taxWithheld` (薪資扣繳), which is 0 below the withholding threshold. The
   threshold and the part-time 勞保/健保 rules are not in `docs/sources.md` yet
   and must be verified first (§5, figures list). `turnView` already returns
   the slip; the UI reveals it line by line.
6. **Chapters.** A chapter triggers on a state predicate (age, month, stage,
   EF months, a pending event) checked at `finishTurn`. New `chapters`
   record: `{ [slug]: { part, status, startedTurn, finishedTurn } }`. While a
   chapter part is open, the main button is the chapter. A chapter's result
   comes back as a new server-only Action (`chapterResult`), built by the
   server from the scored outcome, never from the browser. That keeps "no
   client can set money".
7. **Life state replaces the profile for the life.** Today the profile feeds
   the game (`careerJob`, `creditRecord`, `studentLoanMonthly`). In the life,
   the chapter writes into the save and the save is the truth. The course tab
   keeps the profile path. Both stay. A practice run must never reach either
   (§6).
8. **Two kinds of unlock.** Keep move unlocks derived from completions (a
   chapter finishing is a line completion, so this keeps working). The new
   milestone unlocks are cosmetic, are stored in the save (`cosmetics`) and
   are a different thing. They need D1.
9. **「如果當初」.** Before a flagged big decision, the server keeps one
   snapshot of the state (`whatIf.snapshot`, server-only, overwritten by the
   next big decision). The side branch is `applyAction(clone(snapshot),
   otherChoice, ctx)`, then the rest of the same month on autopilot. Because
   draws are keyed by (seed, turn, label), the side branch meets the same
   events, so the comparison is fair. Nothing from it is saved except
   `whatIf.seen: [turn, key][]`. Test: the real save is byte-identical before
   and after a what-if call.
10. **Year recap.** `history` keeps 36 full turns, then year summaries. Turn
    records gain a `decisions` list (what was chosen, its money effect and
    whether it raised or lowered safety). "Best" and "worst" are judged on
    safety (emergency fund, debt, overdue), not net worth, the same rule the
    class leaderboard uses (`class.ts`).
11. **Class rooms** keep `classGameContext()` and start at the adult stage
    (see D9). No change to `rankTeams`.

## 3. Chapter map

Course length from `courseOutline()` (`lib/curriculum.ts`); a chapter is 5 to
15 minutes, so the parts column is what the length forces.

| Line | Life moment | Age | Reads from the life | Writes back | Runs (no second copy) | Parts |
|---|---|---|---|---|---|---|
| 消費線 `qixin` (30 min) | First month with your own money: allowance plus first part-time pay. *Missing from the prompt's list.* | 16 | allowance, part-time net pay | lifestyle level, `editBills` | stations 1, 2 (`qixin_first_month_v1`, `qixin_budget_gap_v1`), `qixin_need_want_v1` | 2 |
| 存錢線 `cunqian` (31) | Saving up for something you want (phone, concert, trip) | 16 | cash, allowance | goal (`profile.goal` today), 活存, `timeDeposit` | stations 3, 6 (`cunqian_smart_goal_v1`, `cunqian_compound_v1`), `SavingsSim` | 2 |
| 職涯線 `zhiya` (30) | Part 1: first part-time job (興趣地圖). Part 2: first full-time job, 22 | 17, 22 | school track and 科 | `job` (path, gross) | stations 39, 40, `CareerSim` | 2 |
| 詐騙線 `zhapian` (53) | Never announced. Six cases arrive on the phone at fitting moments: 半價球鞋 (16), 日領 3,000 job (17, during the job hunt), 好朋友借點數 (any), 地檢署來電 (19), 客服誤設分期 (after first card or installment), 投資老師群組 (after first ETF) | 16–24 | phone, cash, card, holdings | loss or nothing; `scamHelp`; "turned down a scam" milestone | stations 9–13, `zhapian_case1..6_v1` | 6 cases |
| 信用線 `xinyong` (39) | First installment offer (phone 分期) at 18; first card later, once there is income | 18–22 | cash, income | `card`, `creditRecord` (from the statement task, as today) | stations 4, 7, `xinyong_*` tasks | 3 |
| 學貸線 `xuedai` (43) | Only if they choose university, at 18 | 18 | school choice, family support | `studentLoanMonthly` (from the sim's own outcome, as today) | stations 14–18, `StudentLoanSim` | 3 |
| 租屋線 `zuwu` (40) | Moving out: dorm or 雅房 at 18 (university), or first rental at 22 | 18 or 22 | income, cash for 押金 | `housing`, rent | stations 24–28, `LeaseSim` | 3 |
| 報稅線 `baoshui` (40) | Part 1: the 扣繳憑單 from the part-time job (station 21 is exactly this), the May after it. Part 2: the first May after a full working year | 18, 23 | last year's income from `history` | tax bill or refund (`realTax`) | stations 19–23, `TaxSim` | 3 |
| 保險線 `baoxian` (38) | First full-time pay slip (勞保/健保 lines), or right after a scooter accident or hospital event, whichever comes first | 22+ | pay slip, last event | `insurance` | stations 29–33, `InsuranceSim` | 3 |
| 投資線 `touzi` (29) | First month the emergency fund reaches 3 months (the readiness check already exists: `readinessProblem`) | ~23–24 | EF months, card revolving | ETF moves, `etfMonthly` | stations 5, 8, 42, `touzi_*` tasks; stock sim upgrade later | 2 |
| 創業線 `chuangye` (40) | Optional side path: 副業 offer after 20 (or a school-fair booth for 高職 students) | 17 or 20+ | cash | `sideBusiness` | stations 34–38, `EntrepreneurSim` | 3 |
| 財務決策線 `caiwujuece` (18) | Capstone: parents or a friend push a 預售屋, a few years into work | ~25–26 | everything (`capstoneSnapshot` already reads the save) | the finale decision | station 41, `BuyVsRentSim` | 1 |

**Lines that do not fit a moment cleanly:**

- **學貸線** exists only on the university path. A player who goes to work at 18
  never meets it in the life. It stays in 練習 and 課程 for them.
- **報稅線 part 1** works only if part-time pay had tax withheld or an 扣繳憑單
  was issued. If the verified rules say nothing is withheld at prologue
  wages, part 1 becomes "you get a 扣繳憑單 showing NT$0 withheld, here's why",
  which is still the right lesson.
- **信用線**: whether an 18-year-old student can get a card, and with what
  limit, is a regulatory fact I have not verified. Until it is, the moment is
  an installment offer, not a card.
- **創業線** has no natural moment for most players. Keep it optional.
- **財務決策線**: buying a home at 25 on a first salary is not realistic in
  Taiwan. Framed as "someone is pushing you", it teaches the right thing:
  the three checks say no. The content already says this.

## 4. Art sources

Allowed licenses per your rules: CC0, MIT, SIL OFL, CC BY. I read each license
on its source page (quotes below are from those pages, 2026-12-03).

### Option A: Open Peeps, Pablo Stanley (recommended)

- **Link:** https://www.openpeeps.com/ (download: https://gum.co/openpeeps)
- **License:** "Free for commercial and personal use under CC0 License." and
  "The library is in the public domain under the CC0 License."
- **Parts:** separate hair, faces (expressions), facial hair, accessories,
  and bodies in standing, sitting and bust poses; the site counts "over
  584,688 possible combinations". SVG and PNG, Figma and Sketch sources.
- **Why it fits:** hand-drawn ink, closer to an editorial illustration than a
  cartoon, so it won't read as childish (you rejected chibi in October). The
  faces carry real expressions, so mood can show on the face and in the pose,
  as Phase 2 asks. Bodies come in outfits, so "work clothes after the first
  job" is a body swap.
- **Limits:** line art with flat fills; skin tone and clothing color are fills
  set in the SVG (DiceBear's version already varies them). Rooms are not included.

![Open Peeps combinations, 390 wide](plan-life/art/open-peeps-dicebear-390.png)
![Open Peeps combinations, 360 wide](plan-life/art/open-peeps-dicebear-360.png)
![openpeeps.com at 390, with the license line](plan-life/art/open-peeps-site-390.png)

### Option B: Humaaans, Pablo Stanley

- **Link:** https://www.humaaans.com/ (download: https://gum.co/humaaans)
- **License:** "Free for commercial or personal use. CC0 Public Domain
  License." Note: one secondary site lists CC BY 4.0. The Gumroad page did not
  render for me. I would confirm the license text inside the download before
  using it.
- **Parts:** full bodies from head, top, bottom and shoes, posable, with
  recolorable clothes, hair and skin, plus scenes and backgrounds (the site
  shows abstract backdrops, not homes).
- **Why it might fit:** full color, full body, has a few scene pieces.
- **Why I rank it second:** the flat corporate-illustration look has been
  everywhere since 2019 ("Corporate Memphis"). It risks the generic look you
  called "REALLY AI". Its scenes are abstract backdrops, not Taiwanese homes.

![Humaaans, 390 wide](plan-life/art/humaaans-site-390.png)
![Humaaans, 360 wide](plan-life/art/humaaans-site-360.png)

### Option C: Notionists, Zoish

- **Link:** https://www.dicebear.com/styles/notionists/ (source:
  https://heyzoish.gumroad.com/l/notionists)
- **License:** DiceBear states "This style is a remix of Notionists by Zoish,
  licensed under CC0 1.0." The artist's own page did not load, so I have only
  this secondary source.
- **Parts:** hair, brows, eyes, glasses, nose, lips, beard, upper-body
  outfits, hand gestures and small props (a phone).
- **Limits:** half body only. No standing character, so the character can't
  "stand in their room". Best as the small avatar in lists and the phone.

![Notionists combinations, 390 wide](plan-life/art/notionists-dicebear-390.png)
![Notionists combinations, 360 wide](plan-life/art/notionists-dicebear-360.png)

### Looked at and rejected

- **Kenney Modular Characters** (CC0, 425 assets, 2014): layered, but the look
  is the chunky cartoon you rejected.
  ![Kenney Modular Characters](plan-life/art/kenney-modular-390.png)
- **Avataaars** (DiceBear lists it as "artist's own terms"), **unDraw, DrawKit,
  Storyset, Blush**: custom licenses, not on your allowed list.
- **The Character Creator** (charactercreator.org): CC BY-NC. NC is not allowed.
- **LAYERLAB 2D Art Maker** and similar paid packs: good layered parts, but a
  commercial license is not on your allowed list (D3 if you want to widen it).

**About the screenshots.** The Open Peeps and Notionists grids are DiceBear's
renders of each kit's own parts, with random seeds, at 390×844 and 360×740.
So they show one accessory you wouldn't pick (an eye patch) and busts only.
The full-body Open Peeps and Humaaans parts are behind a Gumroad download
(pay-what-you-want with an email form). I did not download them: a download
needs your OK, and the form needs your details. Once you pick, Phase 1 starts
by getting the files and showing full-body combinations at both sizes before
anything is built.

### Rooms and scenes

None of the open kits has a Taiwanese 高中生's room, a 雅房, a 套房 or a 頂加.
Humaaans' scenes are abstract backdrops. Kenney's Furniture Kit
(CC0) is 3D and would clash with hand-drawn people. Options are in D3. I
recommend commissioning 5 rooms in the Open Peeps line style from an
illustrator, licensed CC BY or work-for-hire. Until they exist, the home
screen uses a calm tinted background with the place named in text, not a
drawn room.

### Type, icons, motion (checked)

- **Game text:** jf open 粉圓 (`justfont/open-huninn-font`): "released under the
  SIL Open Font License 1.1". 源泉圓體 (`ButTaiwan/gensen-font`): SIL OFL 1.1,
  v2.100 (2024-08-22). I recommend 粉圓: it covers Bopomofo and Taigi
  symbols, and it is on Google Fonts as "Huninn", which makes subsetting easy.
  Course reading keeps Noto.
- **Icons:** Phosphor (`phosphor-icons/core`), "MIT © Phosphor Icons", about
  1,240 icons in six weights. It replaces `components/game/icons.tsx`.
- **Motion:** `motion` (`motiondivision/motion`), "Motion is MIT licensed".
  Motion+ is a separate paid product; we don't need it.

## 5. Data

**Prefer JSON in `life_game_saves.state`** for everything in the life:
stage, school, chapters, cosmetics, what-if seen, decisions. No new table for
the life.

**Migration 28 (additive, with a down file):**

- `task_results.context`, `simulation_runs.context`, `line_tests.context`:
  `text not null default 'course'`, check `in ('course','life','practice')`.
  Existing rows read as `course`, so nothing changes for old data or teacher
  pages.
- Test it in `supabase/test/run-redesign-migrations.sh` (up, down, up, twice),
  add it to `local/setup-local-db.sh`, rebuild `schema.sql`, update
  `docs/database.md`. The code must work without the column until you apply
  it, like `lacksMigration27()`.

**RLS.** Today every table has RLS on with no policies, and only the server's
service role reads or writes. That is already stricter than "a student reads
only their own rows": no browser reads any row. New columns keep this. I
recommend not adding per-student policies, since they would open a path that
doesn't exist today.

**How chapters write, so teacher pages and grades keep working:**

| Table | Today | In a chapter |
|---|---|---|
| `task_results` | one row per attempt via `submitTask` (scored on the server) | the same call, `context: 'life'` |
| `module_progress` | written on a pass or the second attempt | same: a chapter part that runs station N writes station N. Line completion then follows its normal path (`recordCompletionIfDone`), so teacher pages see it as today |
| `simulation_runs` | one row per final, kind per sim (`dispatchSimulation`) | same route, `context: 'life'` |
| `line_tests` | `POST /api/line-test` **stores whatever score the browser sends** (it checks only the range) | must move to the server first: post the answers and score them from `lib/prePostQuestions.ts` on the server. The bank stays out of the browser bundle (today `QuizPlay` imports it, backend-roadmap item 8) |
| `line_completions` | sticky record of a finished line | unchanged |
| `daily_activity` | bumped by a finished turn and a station | add a chapter finish (Phase 5) |

**Pre-test and post-test in the game's style.** Each line's bank has 10
questions (財務決策線 has 3). A chapter opens with 2 or 3 of them. Scored as the
same bank, they would be compared with full 10-question attempts, and
`comparablePrePost` would reject or mislead. So a chapter's quick test gets
its own bank version per line (for example `life-1`), still on the same
questions, and teacher reports compare like with like. See D7.

**Practice (練習).** Results go to the same tables with `context:
'practice'`. Practice must not write `module_progress`, the profile, the
save or `line_completions`. Every read that feeds the life must skip
practice rows. This matters: `gameContextFor()` reads the latest 學貸線 run
for the monthly repayment, so one practice run would change the life today.

**Figures to verify and add to `docs/sources.md` before Phase 3** (none are
there yet):

- 2026 最低時薪 (part-time hourly wage) and its 2027 change (item 1 notes the
  monthly 2027 rate only).
- 勞保 and 健保 for part-time workers and for students (the lowest insured
  brackets, and when a student is a dependant).
- 薪資扣繳: the monthly threshold below which nothing is withheld, and the
  5% rule.
- 健保 bracket table (item 15 is "not in repo").
- Credit card rules for 18 to 20-year-old students (number of cards, limit,
  parent consent).
- Typical 高中生 allowance and phone plan prices: likely 示意, labelled as
  such.

## 6. What could break

- **Class mode.** Quiz rooms don't touch the engine, so they're safe. Life
  rooms build saves with `newGame` plus the neutral context. After v2, a team
  save must start at the adult stage, or a 45-minute class spends half its
  time in the prologue. `rankTeams` re-parses `state`, so it needs the
  migrate step too, or it silently drops v1 team saves as "unreadable".
- **Guest play and `GuestSync`.** Today a guest plays a course's first module,
  scored as `GUEST` and stored in `localStorage` until sign-up. The life needs
  a server-run state for a guest, but `life_game_saves.student_id` is `NOT
  NULL`. Options are in D8. Whatever we pick, a guest's money must still come
  from the server's engine, never from the browser.
- **Teacher pages.** `/teachers` reads course content only (`lib/lessonPlan.ts`),
  so it's safe. Class quiz results read `class_participants`, which is
  untouched. Grades (`lib/grades.ts`) take the best attempt from
  `task_results`. If practice rows aren't filtered, a practice attempt could
  raise a grade (D6).
- **The tour.** `lib/tour.ts` and `TourProvider` branch on `LIFE_SIM` and
  target `data-tour-id`s on `/today`. With `/life` as home the tour needs new
  steps or must stay off there. Phase 2 says "no tutorial screens", so I'd
  switch the home tour off when the new flag is on.
- **`/turn`, `/status`, `/moves`, `/play`, `/dashboard`, `/today`.** All exist
  (`app/(app)/turn`, `app/(app)/(tabs)/status|moves|today`, `app/(game)/play`,
  `app/(game)/dashboard`). Phase 4 redirects or reuses them. `/dashboard` and
  `/simulate` already redirect signed-in students through `HomePage.tsx`.
- **`LIFE_SIM`** is read in 12 files (`TabBar`, `today`, `map`, three `line/*`
  pages, `StationWorkspace`, `Catalogue`, `answers.ts`, `TourProvider`,
  `lib/tour.ts`). The new flag must win in each, which is a small, contained
  change.
- **Two character systems exist.** `components/avatar/` (stored on the
  student; used by the game home, onboarding and `/play`) and
  `components/art/` (`Character.tsx` and 13 drawn scenes; used by
  `/creator`, the train ride and `/dev/character`). Both are drawn in code. Phase 1 replaces both with the kit;
  `students.avatar` stays the stored choice, mapped part by part.
- **Tests and checks.** `tests/avatar.test.ts` fails on any avatar prop beyond
  parts and mood, and on any money-related identifier (RULE 6). `tests/lifeGame.test.ts`
  builds v1 states directly. `scripts/check-content.ts` and block A2 of
  `check-sim-contract.ts` need a chapter's kinds registered like any other.
  `scripts/check-screens.mjs` walks today's screens and must learn the new
  ones (Phase 1, item 7). `check-design-static.mjs` and the "no raw hex" rule:
  kit SVGs carry hex, so asset files need to be exempt by path, as
  `components/art/look.ts` is now.

## 7. Decisions I need from you

1. **RULE 6.** `lib/avatar.ts` and `tests/avatar.test.ts` forbid any avatar
   part or visual state that depends on money, spending, purchases or course
   standing (from the October master prompt). This build asks for three things
   that break it: work clothes after the first job, cosmetic unlocks for money
   milestones, and a home background that changes with housing choices. My
   recommendation: amend it to *"nothing can be bought, and nothing shows how
   much money you have; it can show a habit, a life stage or a choice you
   made."* Mood already works this way (it comes from stress, which measures
   security). The test would change with it. Do you want that change?
2. **Character kit:** A Open Peeps (recommended), B Humaaans, or C Notionists.
   And who downloads the source files from Gumroad: you, or me with your OK
   (the form may ask for an email)?
3. **Rooms:** (a) commission about 5 rooms in the kit's style, CC BY or
   work-for-hire (recommended); (b) widen the allowed licenses to a paid
   commercial pack; (c) no drawn rooms, a tinted background with the place
   named in text.
4. **The bridge, 18 to 22:** yearly cards with chapters stopping at their
   months (recommended), or month by month.
5. **The choice at 18:** university or work, and for 高職 students also 四技 or
   work. Is that the full set? A 普高 student who works at 18 skips 學貸線.
6. **Practice results:** stored with `context: 'practice'`. Recommended: they
   never complete a line and never count toward grades. Agree?
7. **Chapter quick tests:** 2 or 3 of the line's 10 questions, with their own
   bank version so they aren't compared with the 10-question test. Agree?
8. **Guest life:** (a) a server-signed state token held in the browser. The
   server checks the signature on every action, and nothing is stored until
   sign-up (recommended: no rows for anonymous minors). (b) An anonymous
   student row created on first play.
9. **Class life rooms:** keep starting at 22 (recommended, fits a 45-minute
   class), or start in the prologue.
10. **Existing saves:** v1 saves continue as adults where they are, with a
    「開始新的人生」 option (recommended), or every student starts over.
11. **Dec 1 plan doc and pilot kit:** neither is in the repo. Send them, or
    confirm the pilot kit isn't merged and I shouldn't wait for it.
12. **Credit card at 18:** until the rules are verified, 信用線 opens on an
    installment offer at 18 and the card comes with the first full-time job.
    OK?
