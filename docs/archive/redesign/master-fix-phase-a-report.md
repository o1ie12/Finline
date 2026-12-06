# Master fix spec, Phase A: quick fixes (report)

Branch `fix/phase-a`, from `main` at `24d29b7` (PR #20 merged). Written 2026-12-06.

## Read this first

1. **健保 2027 tables are not published yet.** On 2026-12-06 健保署 had only the 115年 (2026) 投保金額分級表 and 負擔金額表, on nhi.gov.tw and in 全國法規資料庫. So 2027 uses the 2026 health tables (`PAYROLL_2027.healthTableYear = 2026`, `docs/sources.md` item 37). A test names the gap: when 健保署 publishes the 116年 tables, add them, set `healthTableYear` to 2027, and update the 健保 column of the 2027 test cases. I did not fill any number from memory. Every 勞保, 就保, 勞退 and minimum-wage figure for 2027 comes from the official files (items 33 to 36).
2. **A1 has to be merged and deployed before 2027-01-01.** Nothing else is needed on that day. The game reads the date on every request, so it switches at 00:00 Taipei time. I checked the build output: no prerendered page computes a present-day pay figure. The lessons, landing, `/life-kit` and `/onboarding/goal` all render on request.
3. Nothing in Phase A needs a migration.

## What changed

### A1. 2027 pay rules (commit `4770336`)
- `lib/payroll/brackets.ts` keeps the 2026 tables as they were and adds 2027 as a second year: 最低工資 30,900 a month and 205 an hour; the new 勞保 levels (including 29,500 as a below-minimum level); premiums at 12% + 1%; 62 勞退 levels. `payrollYear(on)`, `minimumWage(on)` and `taipeiYear(on)` pick the year in force on a date in Asia/Taipei.
- `payslipFor(gross, { on })` defaults to today. Following D10, documents pass their own month: the 雲朵行銷公司 slip dated 2026/08 still gives 870 / 540 / 32,590. The 人生 game passes the real date. A starter job paying 30,000 is paid at least 2027's minimum from 2027-01-01 (`payableGross`).
- The 時薪 on the 打工 card, the bridge year's 全職 pay and the landing's pay-slip caption all read the year in force.
- `lib/sims/taxFiling.ts`'s own `payslipFor` is left alone, as agreed. `lib/simulation.ts` looks up the date on every call.
- Tests cover exact 2026 and 2027 slips at the bracket edges, two part-time wages, the midnight switch, the game on 2027-01-01, the 2027 table sizes and rates, and the 健保 gap.

**Grep for 196, 205, 29,500, 30,900, 12.5% and 13%** in `content/`, `lib/`, `components/` and `app/` after the change:

| Hit | What it is | Done |
|---|---|---|
| `lib/lifeGame/constants.ts:40-41`, `lib/lifeGame/payroll.ts:23`, `lib/lifeGame/prologueCards.ts:27`, `lib/lifeGame/engine.ts:121` | Comments citing both years with `docs/sources.md` items | Kept; the code reads `minimumWage(on)` |
| `lib/historicalPricesSeed.ts` (11) | 0050/0056 closing prices | Not pay figures, untouched |
| `components/avatar/Outfit.tsx:87`, `components/art/scenes/Zhapian.tsx:31`, `components/game/MiniMap.tsx:32` | SVG coordinates | Untouched |
| Before the change: `MIN_HOURLY_WAGE_2026`, `MIN_MONTHLY_WAGE_2026`, `PART_TIME.hourly`, 「時薪 196」 in `prologueCards.ts`, the constants in `lib/simulation.ts`, the module-level slips in `Module3.tsx`, `Module19.tsx`, `LifePreview.tsx`, `LifeKit.tsx` and `DocumentsPreview.tsx` | Present-day figures | Replaced by a lookup by date |

No copy in `content/` states a 2026 pay figure as current.

### A2. Landing (commit `d6cfff5`)
- The sample question shows both jobs. On a phone it uses two tabs, 工作 A and 工作 B, each holding its slip and its bill sheet. On desktop the jobs sit side by side. It reuses the station's own document components; `lib/jobGroups.ts` groups the documents.
- `app/(site)/page.tsx` reads the session. A signed-in student sees 回到我的人生, with no 不用註冊 line. The bottom card says 歡迎回來 and links home instead of to signup.
- The cards now read 「股票型 ETF 證交稅（股票 0.3%）」 and 「雇主每月至少提繳 6%（依月提繳工資分級表）」. I re-read both sources (證券交易稅條例 §2 and §2-1; 勞工退休金條例 §14) before moving their 查證 date to 2026-12-06.

### A3. Things that look broken (commit `d6cfff5`, plus A3.9)
1. **D14:** labels never move or disappear on hover. This covers `Roll`, `TapButton`, the dock, the tab bar and the sidebar. What's left is a darker color on hover and press, and the arrow nudging 2px.
2. While a chapter holds the month, the payday, card and bridge notices point to the chapter, not to an action the server would refuse. Errors show inside the open sheet: payday, card, summary, what-if, bridge path and bridge year.
3. A new `components/life/ui/useDialog.ts` handles sheets and moment cards: scroll lock, focus moves in and stays there, Escape closes, focus goes back on close. Each also has `aria-modal`, a 44×44 close button and an opaque sticky header.
4. On pay-slip rows the label column shrinks and the NT$ column uses `nowrap` and `tabular-nums`. On a phone, `/line/zhiya`'s hero art stacks instead of overlapping.
5. The speech bubble no longer overlaps the character's hair.
6. Glass surfaces are at 92% (`--glass`) and 96% (`--glass-strong`), with the 1px hairline edge. The game shell's `--card` surfaces were already opaque.
7. The tab rule now lives in `lib/activeTab.ts`, used by the tab bar and the desktop sidebar. A practice run highlights 練習; `/line/*` and `/transfer` highlight 課程; `/join/*` highlights 組隊.
8. With `LIFE_MAIN` on, every 「回到我的學習」 link goes straight to `/life` through `HOME_HREF` and `HOME_LABEL` in `lib/flags.ts`.
9. **The report was true.** On `/line/<slug>/simulation` (the classic page, with no flow), 「為什麼會這樣選」 and the ending card rendered under the simulation before any submission. They now wait for a finished run (`components/sims/simRunStore.tsx`) and go away on 再玩一次 or when the page is left.

### A4. Wording and rules
1. **D12:** a module done on the second try under the pass mark reads 「已完成 · 待加強 · 25%」 and gets a 「再試一次」 link in three places: the course page's grade table, the module's own button and `/grades`. A first try under the mark reads 「待加強，可以再試一次」. Progress and the ledger rule are unchanged. The explanation text on the course page, the catalogue and `/grades` is updated.
2. **D11:** no points anywhere. Removed from `StampReveal` (all 13 simulations), the 護照 card (累積點數), the route view, the 護照 intro and description, and the 狀態 link. The data stays in the database, and `/api/simulation` still returns it.
3. **D15:** the class life screen names the top 3 with their place and score. Every other team is listed by name, with no place or score. A host switch, 「隱藏排名」 (off by default), lists everyone by name. `QuizHost.tsx` is untouched. **D16:** `ROOM_IDLE_MS` is 48 hours, and the /teachers line now reads 「房間在最後一次使用後 48 小時自動關閉，前一晚開好的房間隔天上課也能用。」
4. **Terms and privacy:** the note 「本頁為一般說明，正式版本將經法律專業人士審閱。」 sits at the top of both pages. The 13 歲 line is replaced on both pages, word for word as the spec asks. Privacy now says what is collected and why, keeping it until the student asks for deletion, the 2-day and 10-minute counters, deletion by email (with "don't write your code in the email"), and storage with Supabase and Vercel outside Taiwan. While checking what is actually collected I found two things the old page didn't say, so it now lists them: Google sign-in stores the Google id and email, and the AI coach sends the simulation's numbers (no nickname or school) to Anthropic. The page date and the change log moved to 2026-12-06.
5. The character files are renamed `people.f511277da21b.riv`, `rive.7acfa4bed058.wasm` and `rive_fallback.180675221662.wasm`, each named for the first 12 hex digits of its SHA-256. `immutable` now applies only to hashed names. A test fails if a name doesn't match its bytes or an old name is left in `public/life`.
6. `app/sitemap.ts` no longer puts the current time on every page. Only `/privacy` and `/terms` carry a date, their last legal change; the rest leave it out.
7. `MotionConfig reducedMotion="user"` moved from `LifeShell` to the root layout (`components/MotionRoot.tsx`).

New tests: `tests/phaseA.test.ts` covers A2, A3.7, A3.9, D11, D15, A4.4, A4.6 and A4.7. `tests/curriculum.test.ts` covers D12, `tests/teachers.test.ts` covers D16, and `tests/lifeCharacter.test.ts` covers A4.5.

## Migrations
None.

## Checks
`npx tsc --noEmit`, `npx eslint .` (0 warnings), `npm run check` (345 tests and the content, contract, contrast and design checks), `npm run check:names` (0 hits) and `npm run build` all pass.

## Unsure, or for you to decide
- **Retention.** Privacy says accounts are kept until the student asks for deletion, because that is what happens today. If you want a limit (for example, deleting accounts unused for two years), the lawyer review is the time to decide; it needs a small job.
- **Deletion.** It works by email. There is no delete button in settings. The page asks for the nickname and school, not the code.
- **The class leaderboard API** (`GET /api/class/life/leaderboard`) still returns every team's place to anyone with the room id; D15 changes only what the class screen shows. The room id is a UUID the host's browser holds. Say if you want the API to drop places beyond the top 3 too.
- **The grade table on `/grades` at 390 px** scrolls sideways (as before), so 「已完成 · 待加強」 and 再試一次 are partly off-screen until you swipe. The course page's module button shows 再試一次 without scrolling.
- **Old tabs after deploy.** A tab opened before the deploy asks for the old character file names and gets a 404 until it reloads; the character space stays empty in that tab (the page still works).
- `supabase/migration-27-class-room-limits.sql` still says "12 hours" in a comment. It is applied, so I left it.

## Screenshots
Phone (390×844) and desktop (1440×900) in `docs/archive/redesign/master-fix/phase-a/`. Desktop files start with `desktop-`.

| File | Shows |
|---|---|
| 01–04 | Landing: top, 工作 A, 工作 B, the 這裡不是美國 cards |
| 05–09 | Terms and privacy: the note, under-18, where data is stored, how long it's kept |
| 10 | /teachers: 48 小時 |
| 11 | A pay slip on a phone: no amount cut off |
| 12–13 | Landing signed in: 回到我的人生, 歡迎回來 |
| 14–16 | /life: the bubble clears the character; a sheet with its close button; after Escape |
| 17–18b | /line/zhiya: hero stacked on a phone; 已完成 · 待加強 and 再試一次 |
| 19 | /grades |
| 20 | Classic simulation before submitting: no 「為什麼會這樣選」 at the bottom |
| 21–22 | 練習 highlighted on a practice run; 課程 on /transfer |
| 23 | 護照 without points |
| 24–26 | Class life: top 3, the others by name, 隱藏排名 on (made-up teams) |

## 5-minute phone test
1. Signed out, open the home page. Scroll to 先做一題看看, tap 工作 B, and check its slip and bill sheet are both there.
2. Sign in and open the home page. The main button says 回到我的人生, and the card at the bottom says 歡迎回來.
3. In 人生, open the 零用錢 sheet. The ✕ is easy to hit, the text behind doesn't show through the header, and closing it puts you back where you were.
4. Hover or tap any button and tab: the label never slides away.
5. Open 練習 and start a practice run; 練習 stays highlighted. Open /transfer; 課程 is highlighted.
6. Open /line/zhiya/simulation?classic=1 and scroll to the bottom. Nothing says 「為什麼會這樣選」 until you finish the simulation.
7. Open 護照: no points anywhere.
8. Open /terms and /privacy: the note at the top, and the under-18 line.
9. (Teacher) Open /class/life/host and make a room. The board names only the top 3, and 隱藏排名 lists everyone by name.
