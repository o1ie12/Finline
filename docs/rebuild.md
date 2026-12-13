# Finline (錢途) rebuild

Written 11 December 2026 against `main` at commit `e3b58cb`, plus PR #31 (`2ec9718`).
Save this file in the repo as `docs/rebuild.md`. Claude Code reads it at the start of every phase.

This is the last restructure before the school pilot. When Phase 9 is done, the look and the structure are frozen until real students have used the site.

---

## Where things stand (checked 11 December 2026)

### Already done, do not redo

From PR #31 (merge it before Phase 0):

- Lesson pages have a canonical tag and a share card. The sitemap lists them without `?read=1`.
- Structured data: Organization on every page, Course on `/line/*`, LearningResource on lessons (`lib/structuredData.ts`).
- `public/llms.txt`. `/invest-replay` and `/credits` in the sitemap. The doubled brand in the home share title is gone.
- `/partnerships` is out of the footer and the sitemap.
- 登入 shows on the phone header. Below 360px, 課程目錄 hides so the row fits.
- Sign-up copy says what Google sign-in stores. The name field is labelled 暱稱.
- `tests/sourcesFresh.test.ts` fails when a source is over 12 months old or past its end date. **It will fail on 1 January 2027** because the bond-ETF tax exemption in `securitiesTax` ends 2026-12-31. Re-check that law then.

From earlier work on `main`:

- 人生 is the main product (`NEXT_PUBLIC_LIFE_MAIN`), starts at 16 with a prologue, and a guest can play months 0 and 1.
- The life home is a room with floating cards (`/life`).
- 練習 replays end simulations, but locks the ones the life has not reached.
- `/try/scam` plays the scam game with no account.
- 組隊: groups, join codes and a weekly board.
- An anonymous event log and `npm run funnel:report`.
- Access codes are stored hashed.

### Not done yet (this file covers each one)

| Item | Where in this file |
| --- | --- |
| The one sentence used everywhere. The root layout still says 理財課程 while the homepage says 理財遊戲 | Section 1, Phase 1 |
| `CLAUDE.md` rulebook | Section 3, Phase 1 |
| Brand book, one token file, 172 raw hex colours, text under 12px, three different headers | Section 4, Phase 1 |
| Money shown in red and green. `--life-up`/`--life-down` also drive warnings and status chips, so fix it per use, not by flipping the variable | Section 4.6, Phase 1 |
| The four tabs and the new onboarding | Section 5, Phase 2 |
| The playable "why" landing page | Section 6, Phase 3 |
| An open games tab with 2-minute rounds, story results, share images and friend challenges | Section 7, Phase 4 |
| Life: cliffhanger, short screens, page that scrolls on phones | Section 8, Phase 5 |
| Plain-word list, glossary pages, dates on lesson figures, numbers from code, static public pages, FAQPage data, `/life` and branch pages in the sitemap | Section 9, Phase 6 |
| Stock game v2 (`lib/sims/historicalReplay.ts` has not changed since November) | Section 10, Phase 7 |
| The three FINLEA games | Section 10, Phase 8 |
| "免費，沒有廣告" promise, stronger login codes, lawyer review, tested backup restore | Sections 2, 5 and 13 |

### Answers to Claude Code's PR #31 questions

1. The one sentence is game first (section 1).
2. Money direction: neutral ink with + or − and ▲ or ▼. No red or green for money (section 4.6).
3. Reword to 學生永遠免費 and drop 沒有廣告 (section 2, item 11).

---

## 0. How to use this file

The 8 rules every game and life screen is built on (sections 6 to 8 apply them):

1. First tap within 5 seconds. No intro, no sign-up, no reading.
2. 2-minute rounds, with the option to keep going.
3. Consequences, not scores. Show what happened to the character.
4. A result worth sending to a friend.
5. Play against friends on the same draw.
6. End a session on a cliffhanger.
7. Use their real life: drinks, concerts, phone plans, part-time jobs, IG scams.
8. Cut the text. One sentence per screen.

Badges, points and streaks on their own are not a feature.

Steps:

1. Commit this file as `docs/rebuild.md` on `main`.
2. For each phase, make a new branch, open Claude Code, and paste the prompt in section 12 with the phase number filled in.
3. Claude Code builds only that phase, writes a short report, and opens a PR. It does not merge.
4. Ryan plays the Vercel preview on a phone. Oliver merges after `npm run check` passes and Ryan says yes.
5. Any database migration is run by hand in Supabase by Oliver, right before the merge, after a backup.

### Seeing it before it goes live

Nothing in this rebuild reaches finlinetw.org until Phase 9 turns `NEXT_PUBLIC_TABS_V2` on in Production. Two ways to see it before then:

**On a phone, from the PR.** Open the PR on GitHub and tap **Visit Preview** in the Vercel bot's comment. Oliver sets this up once in Vercel:

- Add `NEXT_PUBLIC_TABS_V2` = `1` for the **Preview** environment only.
- Turn off Vercel Authentication for previews (Settings → Deployment Protection), or the link asks for a Vercel login.

**On a computer, at localhost.** Needs Node.js, Git and the `.env.local` file from Oliver.

```bash
git fetch
git checkout rebuild/landing        # the phase branch you want to see
npm install
NEXT_PUBLIC_TABS_V2=1 npm run dev
```

Open http://localhost:3000. On Windows PowerShell, use `$env:NEXT_PUBLIC_TABS_V2="1"; npm run dev`.

---

## 1. What we are building

**One sentence, used everywhere** (page title, description, footer, about page, `llms.txt`, social bios):

> 錢途是給台灣高中生的理財遊戲：先玩兩分鐘的一局，再從 16 歲過一次自己的人生。

**Four tabs, the same for a visitor and a signed-in student, each one deeper than the last:**

| Tab | Route | What it is | Time it asks for |
| --- | --- | --- | --- |
| 首頁 | `/` | Why money skills matter, shown by playing, not by reading | 60 seconds |
| 遊戲 | `/games` | Every game, open to everyone, 2-minute rounds | 2 to 10 minutes |
| 人生 | `/life` | One life from age 16, month by month | Comes back daily |
| 課程 | `/map` | The 12 courses and 54 units, for depth and for teachers | 30 minutes a unit |

A visitor can use all four tabs without an account. An account is only for keeping progress.

**What already exists and stays** (do not rebuild these):

- The life engine in `lib/lifeGame/`, which already starts at 16 with a prologue, a bridge and adult years, and lets a guest play months 0 and 1.
- The 12 sims in `components/sims/` and `lib/sims/` (named in section 7), the no-account scam game at `/try/scam`, and the 練習 shelf.
- The course platform, grades, 錯題夾, teacher pages and class mode.
- 組隊 (groups, join codes, the weekly board).
- The avatar, `DocArt`, `Payslip`, `PhoneNotice`, `NumberTicker`, `MomentCard`.
- The anonymous event log (`product_events`) and `npm run funnel:report`.
- The sourced figures in `content/sources.ts` and the payroll engine.

---

## 2. Decisions already made

These are settled. Claude Code does not reopen them. Ryan can change a line here before Phase 0 starts.

1. **Tabs are 首頁 / 遊戲 / 人生 / 課程.** 組隊 stops being a tab. It moves inside 遊戲 as 「跟朋友比」 and keeps its `/groups` pages. 設定 stays behind the avatar.
2. **A new student lands on 遊戲 after sign-up.** A student who already chose a home (`students.home`) keeps it.
3. **No game is locked.** Today 練習 locks a game until the life reaches it. That rule is removed. `/practice` redirects to `/games`.
4. **The landing page is played, not read.** No section may be only text and a number.
5. **Light only. No dark mode.** This was decided on 2026-10-24 and stands.
6. **One accent colour on public pages:** `--signal` (amber). Each course line keeps its own colour on its own pages only.
7. **Life keeps starting at 16.**
8. **Money direction is never shown by red or green alone.** See section 4.6.
9. **The stock simulator drops 006208** so its history can start in 2008. 0050 and 006208 track the same index.
10. **Any friend ranking is by decisions, never by raw return.**
11. **"完全免費，沒有廣告" becomes "學生永遠免費".** The no-adverts promise comes off the homepage, the about page and the privacy page.
12. **Everything new sits behind one flag,** `NEXT_PUBLIC_TABS_V2`, on in Preview and off in Production until Phase 9.

---

## 3. Rulebook to put at the top of `CLAUDE.md`

`CLAUDE.md` is a changelog today. Phase 1 puts this block above it, word for word, and moves the dated notes under a heading "Architecture notes".

```md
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
```

---

## 4. Design language

The site reads as AI-made today. Phase 1 writes these rules into `docs/brand.md` (one page) and both owners sign it off. After that it is frozen.

### 4.1 What is banned

These are the tells. A screen that has one of them is not done.

- A white rounded card on a pale grey page. This is the main one. Content sits on the page itself.
- A centred headline with three matching boxes under it.
- Every section built the same way with the same spacing.
- Everything fading up the same way as you scroll.
- Gradients, glows, glass and soft drop shadows on public pages. Glass stays only on floating chrome inside the app, as `CLAUDE.md` already says.
- Icons standing in for content. No icon above a heading.
- Copy that could describe any product. See 4.5.

### 4.2 What we do instead

**Real objects carry the page.** A pay slip, a LINE scam chat, a 發票, a card statement, an 悠遊卡 top-up, a phone bill. `DocArt`, `Payslip` and `PhoneNotice` already draw these. Show them large, at real proportions, tilted 1 to 3 degrees, sometimes cut off by the edge of the screen. They are the pictures. There are no stock illustrations.

**Type does the layout.** Headlines are large and set to the left edge, never centred. A headline can run across the full width and break mid-phrase. Numbers are set in Barlow Condensed at a size that fills the width of a phone.

**Sections are bands, not boxes.** A section is a full-width band of paper, ink or amber. Bands differ in height and layout on purpose. Inside a band, things are separated by space and by a 1px hairline, not by a box.

**One loud colour.** Amber (`--signal`) is for the one thing to do next and for the one number to notice. Everything else is ink and paper. The four-colour metro stripe is the brand mark and appears once per page.

**Hand-made marks, used sparingly.** A hand-drawn circle around a number, a scribbled arrow, a highlighter stroke under a phrase, a rubber-stamp date. Draw them as SVG paths in `components/art/marks/`. At most two per screen.

**Corners.** 4px on small things and 8px on large ones. Documents have square corners, like paper. No pill shapes except the tab bar.

**The founders are real.** `SHOW_TEAM` in `Landing.tsx` is off because there are no photos. Ryan supplies one real photo of the two founders and two sentences in their own words. That goes on the landing page and `/about`.

### 4.3 Type and touch

- Reading text is 16px on phones. Nothing a student reads is under 14px. Labels are never under 12px. Phase 1 raises the 39 rules that are under 12px.
- Every tap target is at least 44px tall on a phone.
- Fonts stay: Noto Sans TC for text, Barlow and Barlow Condensed for numbers and English. Drop IBM Plex Mono if Barlow's tabular figures cover the numbers.

### 4.4 Motion

The `motion` package is already installed. Use it, plus CSS scroll-driven animation where the browser supports it.

- **Motion shows a consequence.** Money stacks up or drains. A number counts to its value. A chat types itself. A deduction peels off a pay slip. A document slides onto the table.
- **No decoration.** No fade-up on every block, no parallax backgrounds, no floating shapes.
- **Budget.** The landing page has exactly five signature moments (section 6). An app screen has at most one.
- **Scroll scenes pin.** A landing scene pins to the screen while the scroll drives it, then releases. Keep each pin under two screen heights so it never feels stuck.
- **Speed.** A response to a tap is 150 to 250ms. A consequence plays in 600 to 1200ms. Nothing blocks the next tap.
- **Phones first.** Animate only `transform` and `opacity`. Test at 6x CPU throttle. If a scene drops frames on a mid-range Android phone, simplify it.
- **Reduced motion.** Under `prefers-reduced-motion`, every scene shows its end state at once. The 38 files that already respect it keep doing so.

### 4.5 Voice

Write the way a 17-year-old would say it to a friend. Short. Concrete. A little dry.

| Do not write | Write |
| --- | --- |
| 提升你的財務素養 | 你第一份薪水會被扣掉多少？猜猜看。 |
| 了解詐騙的常見手法 | 時薪 800，只要借帳戶。你接嗎？ |
| 複利的力量超乎想像，你會後悔沒有更早開始 | 每天少喝一杯，到 22 歲是這麼多。 |
| 立即開始你的學習旅程 | 玩一局 |

Rules:

- One sentence per game screen. If a screen needs a paragraph, it belongs in 課程.
- A headline is a question or a situation, never a topic.
- No lists of three adjectives. No "不只是…更是…".
- No 我們, no emoji (existing rule).
- Metro words stay as decoration but the label says what the thing does: 轉乘站 becomes 跨課主題. Course codes (FL202, CA, FR) show only on `/teachers`.
- Ryan reads every new Chinese line out loud before a phase merges. If he would not say it, it is rewritten.

### 4.6 Money colours

Taiwan's stock apps show a rise in red and a fall in green. The life game does the opposite today (`--life-up: var(--good)` in `components/life/ui/life.css`).

- Money going up or down is shown with a sign (+ or −), an arrow (▲ or ▼), and ink. Amber may mark the one change to notice.
- `--good` and `--bad` are for right and wrong answers only.
- Remove `--life-up` and `--life-down` as colour carriers.

### 4.7 Tokens

- Fold `--life-*` and `--tt-*` into `app/tokens.css`. One token file.
- Replace the 172 raw hex colours and the raw `border-radius` values outside the token file. Art files keep their exception.
- Extend `scripts/check-design-static.mjs` to cover `components/landing`, `components/games`, `components/sims`, `components/play` and `app/(site)`, and to fail on text under 12px and on raw px radius.
- One header component for every public page. Today there are three.

---

## 5. Shell and tabs (Phase 2)

- `components/ui/TabBar.tsx` gets a fourth branch behind `NEXT_PUBLIC_TABS_V2`: 首頁 `/`, 遊戲 `/games`, 人生 `/life`, 課程 `/map`.
- The same bar shows to a signed-out visitor. Public and signed-in pages share one frame so the site stops looking like three products.
- On a phone the bar is at the bottom. A signed-out phone header always shows 登入 (PR #31 fixed this on the current header; keep it in the new frame).
- `/practice` redirects to `/games`. `/lines` and `/map` keep rendering `RouteHub`.
- `students.home` gains the value `games`. `migration-37` limits the column to `life` and `courses` (`students_home_check`), so write migration 38 to allow `games`, with a down file. It is applied by hand.
- `lib/flags.ts`: `HOME_HREF` and `homeFor()` return `/games` for a new account when the flag is on.
- 設定 opens from the avatar. 組隊 opens from 遊戲.

### Onboarding

The flow today asks too much before the fun starts. The new one:

1. Land on `/`. The hero is a choice. Tap it. No account, no tour, no intro screen.
2. See what happened. Two buttons: 再玩一局 (to `/games`) and 開始你的人生 (to `/life/start`).
3. Play as a guest for as long as they like. Guest results wait in `sessionStorage` and `localStorage`, the way `/try/scam` and `GuestSync` already work.
4. The first ask to sign up comes after the second finished game or the end of month 1 of the life, whichever is first. It says 留住你的進度. One field: 暱稱.
5. The tour is offered after sign-up, never before play. It can be skipped.

Sign-up fixes:

- The 暱稱 label and the Google wording are done in PR #31. Keep them.
- Access codes become 8 to 10 characters with letters, with a site-wide limit on wrong guesses. This is on the ask-first list.

---

## 6. 首頁: the "why" page (Phase 3)

The page answers "why should I care about money?" by letting the visitor play five short scenes. Each scene is a band. Each band looks different. Each scene ends on a real, sourced number that appears as the answer to what they just did.

Replace `components/landing/Landing.tsx`. Remove the hero A/B test (`NEXT_PUBLIC_LANDING_SPLIT`) and the Taiwan facts block. Keep the `Tracked` event helpers and add one event per scene.

### Scene 1. The offer (hero, first screen)

- A phone notice slides in, using `PhoneNotice`: 「時薪 800，在家就能做，只要借我們你的帳戶收款。」
- Headline, left edge, large: 你接嗎？
- Two buttons: 接 and 不接. This is the first tap, inside 5 seconds.
- 接: the notice turns into a bank letter stamped 警示帳戶, then one line: 「你的帳戶被凍結。你不是被騙的人，你是嫌疑人。」
- 不接: a second message arrives: 「不然時薪 1,200？」 Then one line: 「會一直加價的工作，就不是工作。」
- The number that follows: young people as suspects in fraud cases (stat S3 below).
- One link under it: 再玩一局.

### Scene 2. One drink

- Headline: 每天一杯手搖，到 22 歲是多少？
- A slider for the price of the drink and for cups a week. Reuse `lib/sims/bubbleTea.ts`.
- As the page scrolls, coins stack and a `NumberTicker` counts the total at 18, at 22 and at 30.
- The total is a plain sum, worked out in code. A second line may show the same money in a 定存 at the rate in `lib/rates.ts`, labelled 示意.
- No stock or ETF projection on this page.
- Closing line: 「不是叫你不要喝。是讓你知道它多少錢。」

### Scene 3. The pay slip

- Headline: 時薪 205，做滿一個月。你覺得實領多少？
- The visitor types or slides a guess first.
- A real pay slip (`components/life/Payslip.tsx`) slides onto the table. As the page scrolls, each deduction peels off and is named in one short line.
- Every figure comes from `lib/payroll/` with the 2027 rules. Nothing is typed by hand.
- The number that follows: how few young people know who pays into their 勞退 (stat S5).

### Scene 4. The message

- A LINE-style chat types itself: a seller on a marketplace asks for a deposit to hold a pair of sneakers. This is the `sneakers` card already in `lib/lifeGame/prologueCards.ts`.
- Three replies to tap, the same three the card has.
- The number that follows: fraud victims by age (stats S1 and S2).
- Then one large line with this month's national figure (stat S4), set in Barlow Condensed across the width.

### Scene 5. Three doors

- The metro stripe draws itself across the screen and stops at three stations: 遊戲 (2 分鐘), 人生 (從 16 歲開始), 課程 (想知道為什麼).
- One main button in amber: 玩一局. Two quiet links for the other two.
- Under it: the founders' photo and their two sentences, then the footer.

### The numbers

Each row goes into `content/sources.ts` with a `checkedOn` date and is shown under its scene in small text, the way the page already cites law articles. **Before shipping, open the primary source for each row and confirm the figure. If a figure cannot be confirmed at its primary source, leave that scene without a number. Do not replace it with another one from memory.**

| Id | What it says | Figure | Period | Primary source to confirm |
| --- | --- | --- | --- | --- |
| S1 | The age group with the highest fraud victim rate is 18 to 23 | 1,152.56 victims per 100,000 people | Sept to Dec 2024 | 警政署 警政統計通報 114 年第 14 週, npa.gov.tw |
| S2 | For victims under 18, the most common fraud is fake online selling | Ranked first | Same report | Same report |
| S3 | Young people (12 to 23) arrested in fraud cases, and how many were 車手 | 17,942 people, about 46% as 車手 | Jan to Aug 2025 | 警政署 警政統計通報 114 年第 42 週, npa.gov.tw |
| S4 | Fraud losses reported in Taiwan in one month | 10,955 cases, NT$5.49 billion | Nov 2026 | 165 打詐儀錶板, 165dashboard.tw |
| S5 | Young people who do not know who pays into 勞退 | 68% | 2022 survey | FINLEA 2022 全台青年財金素養調查, finlea.org.tw |
| S6 | Average money-skills score of 高中職 students | 49.26 out of 100 | 2022 survey | Same FINLEA survey |
| S7 | Students aged 15 to 18 who have met a financial scam | About 1 in 5, of 1,997 surveyed | 2025 survey | 台北富邦銀行 and 親子天下 青少年財務健康基礎大調查 |
| S8 | Minimum hourly wage from 1 January 2027 | NT$205 | 2027 | 勞動部 announcement. Already in `lib/payroll/` |

Notes for the copy:

- S4 changes every month. Show its month beside it. Add a test that fails when its `checkedOn` is more than 60 days old.
- S5, S6 and S7 are survey results. Say who ran the survey and when, in the small text.
- S6 and S7 are spare. Use them on `/about` and in the partner pitch, not as a sixth scene.
- State what happened. Do not add "你也可能是下一個" or any line like it.

### Page rules

- One main action per screen. The only amber button at any moment is the next thing to do.
- Take `/partnerships` out of the footer and the sitemap until a partner signs. Put 「想合作？寫信給我們」 on `/about`.
- Fix the page title so the brand appears once, and pass the one sentence as the description.
- Decision 11 lands here (owner, 2026-12-13): replace 完全免費 and 沒有廣告 with 學生永遠免費 on the landing page (`components/landing/FareGate.tsx`), `/about` and `/privacy`.
- `/about` and the founders' two sentences may say 我們. The rule stays everywhere else.

---

## 7. 遊戲 (Phase 4)

`/games` is the catalogue and `/games/[id]` runs one game on its own, outside any course line and outside the life.

### Catalogue

- `content/games.ts`: a typed list. Each game has an id, a hook written as a situation, a skill tag, minutes, the component it runs, the course unit that explains it, and whether it has a quick round.
- Skill tags come from the type that already exists in `lib/lifeGame/chapters.ts`: 賺 管 借 守 長.
- Fill the list from the 12 existing sims and the stock replay. These 13 games are the whole list:

  | Game | Component | Course |
  | --- | --- | --- |
  | 職涯 | `CareerSim` | 職涯線 |
  | 消費 | `SpendingSim` | 消費線 |
  | 存錢 | `SavingsSim` | 存錢線 |
  | 信用卡 | `CreditCardSim` | 信用線 |
  | 投資 | `InvestingSim` | 投資線 |
  | 詐騙 | `FraudSim` | 詐騙線 |
  | 學貸 | `StudentLoanSim` | 學貸線 |
  | 報稅 | `TaxSim` | 報稅線 |
  | 租屋 | `LeaseSim` | 租屋線 |
  | 保險 | `InsuranceSim` | 保險線 |
  | 創業 | `EntrepreneurSim` | 創業線 |
  | 買房或租房 | `BuyVsRentSim` | 財務決策線 |
  | 歷史回放 | `InvestReplay` (`/invest-replay`, becomes `/games/invest` in Phase 7) | 投資線 |

  The names in the first column are working labels; each game's hook is written in Phase 4 by the voice rules in 4.5.
- Not in the list: `InvestLinkoutSim` (a reflection form for an outside TWSE tool, off behind `NEXT_PUBLIC_INVEST_LINKOUT`, with no confirmed link) and `LineSim` (it only picks the sim for a course).
- A game row shows the hook, the minutes, the tag and the student's last result in words. It is a row on the page with a hairline under it and its document as the picture. It is not a card.
- Filter by tag. Sort by "not played yet" first.
- Every game is open. Nothing is locked.
- A guest can play every game. Extend the `{ guest }` option of `useSimRun` that `FraudSim` already uses.

### The 2-minute round

- Every game gets a quick round: its first 3 to 5 decisions with a fresh random draw. A game that already runs under 3 minutes is its own quick round.
- At the end of a quick round: 再來一局 or 玩完整版.

### The result is a story, not a score

- The result screen says what happened to the character in one or two sentences, with the document that proves it: the frozen-account letter, the card statement, the bank balance.
- Then one line of why, and a link 為什麼會這樣？ to the course unit.
- A score still goes to the server for teachers and grades. The student sees the story first.
- Existing rule stays: the server scores, the page never holds the answers.

### A result worth sending

- Every result has a share image, drawn in the browser like `components/course/ShareCard.tsx`, at 9:16 and 1:1.
- It shows the game, the outcome in one line and a challenge line: 「同一局，換你。」 It carries a link.
- It never shows a name, a school, a real score from a test, or an access code.

### Play against a friend

- The share link is `/games/[id]?seed=…`. The friend plays the exact same draw.
- After the friend finishes, both see a side-by-side of the two outcomes, by nickname.
- Inside a 組隊 group, a member can post a challenge and the group sees who has played it.
- The rule in `lib/groups/rules.ts` says a group never shows money or a test score. A challenge shows only the game's outcome line and in-game money, and only for a result the player chose to share. This widens that rule, so it is on the ask-first list. Claude Code stops and asks before building it.
- Any ranking is by the game's decision score, never by raw return.

### Database

- One new table, `game_plays`: student id (nullable for a guest replay after sign-up), game id, seed, outcome summary, decision score, quick or full, created at. Row-level security so a student reads only their own rows.
- Migration with a down file, tested with `supabase/test/run-redesign-migrations.sh`, applied by hand.
- Check first whether `simulation_runs` with `practice=1` already covers this. If it does, add the missing columns there and skip the new table.

---

## 8. 人生 (Phase 5)

The engine is good. This phase makes the daily session short, gives it a reason to come back, and fixes how it looks.

- **Cliffhanger.** A session ends on something unresolved. `lifeView` already returns `upcoming`. When a student stops, the last screen shows one pending thing from it, such as 「下個月：第一張薪資單」 or 「房東傳了訊息」, and nothing else. Never reveal a hidden roll.
- **Natural stopping point.** After each month's summary, offer 先到這裡 beside 過下個月. Do not cap how much a student can play.
- **One sentence per screen** in the turn flow. Move any longer explanation to the course unit the chapter already links to.
- **Lessons stay after the decision,** as the master fix Phase C set.
- **The avatar reacts** after every choice with the existing mood system. Add nothing that needs new art.
- **Money colours** per section 4.6.
- **Text size and tap size** per section 4.3. `components/life/home.module.css` has text at 10px today.
- **The page scrolls on phones.** Signed-in pages lock the height to the screen today (`fit="board"` in `RouteHub`). Let the document scroll on a phone.
- **A link from a life event to its game.** When an event matches a game, the result offers 去遊戲再練一次.
- **Share at a birthday.** The yearly birthday card gets a share image with the age and one line about the year. No money figure unless the student turns it on.
- Class life rooms must keep working.

---

## 9. 課程 (Phase 6)

The content stays. This phase makes it findable, dated and honest.

- **Tags and filters** on the catalogue: skill (賺 管 借 守 長), level and minutes. This is where the extra depth lives.
- **Plain words.** Create `content/plainWords.ts`: each finance term with its plain wording and a one-line explanation, and each metro word with what it means. `scripts/check-content.ts` fails when a unit uses a listed term before explaining it.
- **Glossary pages** at `/words/[term]`, one per term. The first sentence answers the question. Each links to its unit.
- **Answer first.** A unit's first sentence answers its own title. Remove the regret and fear hooks.
- **Dates on every legal figure.** A unit that quotes a rate, a bracket or an amount shows 「依 2026 年規定・YYYY-MM-DD 查證」 from `content/sources.ts`. Add a test that fails when a `checkedOn` is over 12 months old.
- **Numbers from code.** Pull figures into the prose from the same constants the engine uses. Add a test that finds digits in unit text that are not on an allowlist.
- **Search basics.** Canonical tags, the clean sitemap, structured data and `llms.txt` are done in PR #31. Left to do:
  - Update `public/llms.txt` to the one sentence.
  - FAQPage data on units that end with questions.
  - Add `/life`, `/games` and the branch and bonus pages to the sitemap, with `noindex` on any not meant to be found.
  - At the end of each unit, link the glossary terms it used and one related unit from another line.
- **Speed.** Public pages return `no-store` today. Serve them as static or revalidated pages. Only signed-in pages need to be fresh.
- **Teacher pages** keep the course codes and the lesson plans.

---

## 10. The stock game and the FINLEA games (Phases 7 and 8)

### Phase 7. Stock game v2

It lives at `/games/invest` and is the main game for the 長 tag. Keep the real TWSE closes, the hidden start date and the reveal. ETFs only.

- Self-paced by default: 下一週, 下個月, 下一季. The daily drip stays as an option for class mode.
- Start with NT$100,000 in one constant. Buy and sell at any step with the real fees and tax in `lib/tradingCosts.ts`.
- 定期定額: a fixed monthly amount, with the choice to reinvest dividends.
- News cards at each step, written from what really happened in that period, with no dates or names that give the year away. Each headline is checkable and listed in `docs/sources.md`.
- A mission chosen at the start: 撐過大跌不賣, 贏過 0050, 最大跌幅小於 20%.
- The end report: return against buy-and-hold 0050, the worst drop, panic sells, fees paid, months invested and a decision score. Then the reveal.
- Drop 006208 and load 2008 to 2012 closes for 0050, 0056, 0051 and 0055. If they cannot be downloaded, read CSVs from `scripts/data/`.
- A migration for the new columns and a `sim_trades` table, with a down file.
- A 2-minute quick round: one hidden year, four decisions.

### Phase 8. Three games adapted from FINLEA's class games

Do not start this phase until Ryan has FINLEA's written permission and has written each game's rules on one page in his own words. FINLEA's slides never go in the repo, which is public.

1. 薪水挑戰 (賺, 管)
2. 我是放款專員 (借): the player is the bank and reads each applicant's documents, drawn with `DocArt`.
3. 詐騙偵探 (守): a mystery, reusing what fits from `FraudSim`.

Each is 5 to 10 minutes with a 2-minute quick round, scored on the server, listed in `content/games.ts`, and credited on its first screen as 「改編自 FINLEA 課堂遊戲」.

---

## 11. Phases

Each phase is one branch and one PR. The branch names in the table are suggestions: a session that is given its own branch uses that one. Done means the listed checks pass on a 375px phone screen.

| Phase | Branch | What | Done when |
| --- | --- | --- | --- |
| 0 | `rebuild/plan` | Read the repo and this file. Write `docs/plan-rebuild.md`: what each phase touches, what could break, every conflict with existing rules. No app code. | Owners have answered every question in the plan |
| 1 | `rebuild/brand` | Rulebook in `CLAUDE.md`. `docs/brand.md`. One token file. Type and tap floors. Money colours. One public header. Wider design check. | `npm run check` passes with the wider check. Both owners signed `docs/brand.md` |
| 2 | `rebuild/tabs` | Four tabs behind the flag. One frame for public and signed-in pages. New onboarding. Phone 登入. Sign-up wording. Stronger codes. | A new visitor goes from `/` to a finished game in under 60 seconds with no account |
| 3 | `rebuild/landing` | The five scenes. Sources in `content/sources.ts`. One sentence everywhere. Founders' photo. | Every figure on the page traces to a source or to code. Five scenes run at 6x CPU throttle and under reduced motion |
| 4 | `rebuild/games` | Catalogue, open games, guest play, quick rounds, story results, share image, same-seed challenge. | Every one of the 13 games in section 7 (12 sims and the stock replay) plays from `/games` as a guest and as a student |
| 5 | `rebuild/life` | Cliffhanger, stopping point, one sentence per screen, phone fixes, event-to-game links. | `scripts/life-playthrough.mjs` passes. Class life rooms work |
| 6 | `rebuild/learn` | Tags, plain words, glossary, dates, numbers from code, the rest of the search work, static pages. | No unit quotes a legal figure without a date. Sitemap has no query strings |
| 7 | `rebuild/invest` | Stock game v2. | A full game and a quick round both finish and score on the server |
| 8 | `rebuild/finlea-games` | Three new games. Needs permission first. | Each game has scoring tests and a credit line |
| 9 | `rebuild/freeze` | Walk every journey on a phone. Fix what breaks. Turn the flag on in Production. Freeze. | The walk in section 13 passes. Backup restore tested once |

**Test with real students after Phase 5, before Phases 7 and 8.** If 10 to 20 students do not come back to the life on their own within a week, more games will not fix it.

---

## 12. The prompt to paste

Use this for every phase. Change only the number.

```text
Read CLAUDE.md, AGENTS.md and docs/rebuild.md in full before anything else.

Do Phase N of docs/rebuild.md, and only Phase N, on its own branch (the name in the phase table is a suggestion; use the branch this session was given if it has one).

Rules:
- Section 2 of docs/rebuild.md is settled. Do not reopen it.
- Sections 3 and 4 are the rulebook and the design language. Every screen you touch must follow them. Check each screen against the banned list in 4.1 before you call it done.
- If this file and the code disagree, stop and tell me which one is wrong. Do not guess.
- Anything on the ask-first list: stop and ask before building it.
- Reuse what exists. Section 1 lists it. Do not write a second engine, a second sim or a second token file.
- Read node_modules/next/dist/docs before using a Next.js API.
- All new work sits behind NEXT_PUBLIC_TABS_V2 unless the phase says otherwise.
- Write Chinese copy by the voice rules in 4.5. List every new line of Chinese copy in the report so Ryan can read it aloud.
- Every number a student sees comes from code or content/sources.ts. Open the primary source before adding a figure. If you cannot confirm it, leave it out and say so.
- Any migration gets a down file and a test, and is never applied by you.
- Add tests for every pure function. npm run check must pass.
- Take phone screenshots at 375px of every screen you changed, plus one at 1440px, and put them with the report.
- Never point .env.local at production. Do not touch email.

When done:
1. Write docs/archive/redesign/rebuild-phase-N-report.md: what changed, what you could not verify, every new copy line, and any question for the owners.
2. Add a short dated section to the Architecture notes in CLAUDE.md.
3. Open a PR. Do not merge.
```

For Phase 0 add this line at the end:

```text
Phase 0 writes docs/plan-rebuild.md and no app code. End with a numbered list of questions for the owners.
```

---

## 13. What only Ryan and Oliver can do

### Before Phase 0

- [ ] Ryan: read section 2 and change any decision you disagree with. After Phase 0 starts, they are fixed.
- [ ] Ryan: email FINLEA for permission to adapt the three class games, with credit.
- [ ] Ryan: take one real photo of the two founders and write two sentences about why you made this.
- [ ] Oliver: back up the database with `supabase db dump`. Keep the file out of the repo.
- [ ] Oliver: check which database the Vercel Preview environment points at. Previews should not write to the production database once students use it.
- [ ] Oliver: set `NEXT_PUBLIC_TABS_V2=1` on Preview only.

### Every phase

- [ ] Ryan: read every new Chinese line in the report out loud. Mark the ones you would never say.
- [ ] Ryan: play the preview on your own phone for 15 minutes. Write down where you got bored.
- [ ] Oliver: read the report and the diff. Run any migration by hand after a backup.
- [ ] Both: say yes in the PR before it merges.

### After Phase 5

- [ ] Get 10 to 20 students to play for one 20-minute session. Watch. Do not help. Do not remind them afterwards.
- [ ] A week later run `npm run funnel:report` and count who came back on their own.

### Before Phase 9

- [ ] Walk the whole first session on a 375px screen: land, play a game, start a life, sign up, play month 2, close the tab, come back the next day with the code.
- [ ] Get the privacy and terms pages reviewed by a lawyer or a teacher-union contact. The site collects minors' data.
- [ ] Restore last night's backup once, to prove it works.
- [ ] Put "re-check every rate" on the calendar for 2 January 2027. Minimum wage, 勞保 brackets and tax amounts change on 1 January.
- [ ] Both owners sign that `docs/brand.md` is frozen.

---

## 14. Out of scope

Do not build these during the rebuild.

- A second language.
- Dark mode.
- New course units.
- Paid plans, adverts or any payment code.
- An AI coach on new screens.
- A native app.
- Middle school, university or senior versions. They come after the pilot.
