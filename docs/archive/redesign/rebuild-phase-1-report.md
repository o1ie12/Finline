# Rebuild Phase 1 report: brand, tokens, floors

2026-12-13, branch `claude/kind-lovelace-602stl` (the plan's `rebuild/brand`). Phase 0 was skipped by the owner; the mismatch list it would have held is in section 2.

## 1. What changed

**Live on merge (no visible change, checked by pixel comparison, section 4):**

- `CLAUDE.md`: the rulebook from `docs/rebuild.md` section 3, word for word, under `@AGENTS.md`. The dated notes sit under "Architecture notes". A test holds the block to the plan's text.
- `docs/brand.md`: the brand book, one page. **Not signed yet.**
- **One token file.** `app/tokens.css` now holds the `--life-*` tokens (was `components/life/ui/life.css`), the `--tt-*` tokens (was `train-transition.css`), the Tailwind `@theme` (was `app/globals.css`) and the station palette and older type and spacing names (was `app/(game)/game.css`). Values are unchanged.
- **Raw hex in stylesheets: 172 to 0** outside `app/tokens.css`. Dead `var(--x, #hex)` fallbacks went; where a fallback was live outside a shell, its value became the token's default on `:root`.
- **Raw px radius: 290 rules now read a `--r-*` token.** 28 pill radii on equal-sided boxes became `50%` (a circle is not a pill), and 20 Tailwind `rounded-full` dots became `rounded-[50%]`. 13 lines that draw a shape (the phone on the 人生 home, the metro ride) carry an `art` comment and keep their px.
- **Text floor.** Everything under 12px is 12px: 5 CSS rules and 11 Tailwind classes (9px, 10px and 11px).
- **`--life-up` and `--life-down` are gone.** Each of the 23 uses was decided on its own: money direction reads `--delta-up` / `--delta-down`; right and wrong answers, errors and finished steps read `--good` / `--bad`. The older sims' money reads `text-up` / `text-down`. `lib/moneyDirection.ts` gives the sign and the arrow.
- **The design check is wider** (`scripts/check-design-static.mjs`, rules in `scripts/lib/designRules.mjs`). Everywhere in `app/` and `components/`: no hex in a stylesheet, no text under 12px, no px radius, no `--life-*` / `--tt-*` defined outside the token file. Copy and component-hex rules now also cover `components/landing`, `components/sims`, `components/play`, `components/site`, the site header and footer, and `app/(site)` (`components/games` is listed and skipped until Phase 4 creates it).
- Copy changes that check forced: section 5.
- `scripts/check-contrast.mjs` reads the 人生 colours from `app/tokens.css`. Its table is identical to `main`'s (78 pairs, 0 misses).

**Only with `NEXT_PUBLIC_TABS_V2=1`** (`TABS_V2` in `lib/flags.ts`; the root layout sets `data-v2` on `<html>`; the block at the end of `app/tokens.css`):

- Corners fold to 4px and 8px across the whole app. Pills become 4px; the tab bar keeps its pill (`--r-tabbar`, `--r-tab`). Documents are square (`--r-doc`).
- Money direction is ink. The 人生 number ticker and the month summary show ▲ or ▼ before the number; the older sims print the arrow too.
- IBM Plex Mono is not used (`--font-mono` is Barlow with tabular figures).
- The flat public header, `components/site/PublicHeader.tsx`, replaces `SiteHeader` on every `app/(site)` page and replaces the course page's own bar for a visitor. No glass, no pill, no shadow, nothing amber; every target is 44px tall (measured at 375px and 1440px).

No migration. No new dependency, font or third-party service. No auth, cookie or storage change. No route, table or test deleted.

## 2. Where the plan and the repo disagreed

Asked before building (the owner's answers are what was built):

1. **The flag rule against Phase 1.** Phase 1 is global CSS and would have gone live on merge. Answer: invisible work ships live, visible changes wait for the flag.
2. **Corners.** 4px/8px with no pills restyles all 161 files that used a pill. Answer: tokenise everything, remap app-wide behind the flag.
3. **"Three headers."** `app/(site)` has one (`SiteHeader`). The other two a visitor meets are the course page's own bar and the app shell on `/life`. Answer: build the flat header now.
4. **我們 in legal text.** Answer: privacy and terms are exempt from that one rule until the lawyer's review; everything else was rewritten.

Small, carried on:

- The repo's `docs/rebuild.md` is newer than the uploaded copy (12 sims, rule 7 names both check scripts). The repo copy was used.
- "39 rules under 12px": 16 were found.
- "172 raw hex": exact for stylesheets. Another 87 lines of hex sit in `.tsx` outside the art; the ones inside the checked folders were fixed (9, in four sims), the rest are in older components outside the check's scope (`LineNetworkPanel`, `Passport`, `InvestReplay`, `lessons/`, `design-preview`).
- `homeFor()` is in `lib/modeModel.ts`, not `lib/flags.ts` (section 5 of the plan, Phase 2).
- 沒有廣告 (decision 11) is in `components/landing/FareGate.tsx` and `/privacy`, and 完全免費 is on `/about`. No phase is told to change them. Not touched.

## 3. What Phase 1 did not do

- **`/life` for a visitor still has no header.** The room is a height-locked game screen; putting a header on it changes its layout, and Phase 2 rebuilds that frame with the tab bar. The flat header is on every `app/(site)` page and the course page only.
- **The 14px reading floor is not enforced.** About 300 rules sit at 12px to 13px and a script cannot tell a label from reading text. Only the 12px floor is checked.
- **Tap targets** were measured on the new header only. The rest of the app was not audited for 44px.
- **The banned list (4.1) was not applied to existing screens.** White rounded cards on grey are still everywhere; phases 3 to 6 rebuild those screens. With the flag on, the old screens only get the new corners, money colours and header.
- **Arrows on money** are on the 人生 ticker, the month summary and the older sims. The flag-off screens behind `NEXT_PUBLIC_LIFE_SIM` (`/today`, `/status`, `/turn`) got the ink colour but no arrow.
- `SiteHeader` still exists for production. Phase 9 deletes it.

## 4. What was verified, and what was not

- `NEXT_PUBLIC_LIFE_MAIN=1 npm run check` passes: 448 tests, contract, content, contrast, design (0 problems).
- **Without `NEXT_PUBLIC_LIFE_MAIN=1`, two tests failed, on `main` as well; fixed after the owner's answer (section 7)** (`guest sign-up: the life is replayed…` and `F1: with 人生 on…`). They read a flag that `next.config.ts` sets and the test runner does not. Not caused by this phase and not fixed here.
- `tsc --noEmit`, `eslint` on the touched files, and `next build` with the flag on: clean.
- **Flag off, against `main`:** 20 public and kit pages at 375px and 1440px, screenshots compared pixel by pixel. The only differences are the copy changes in section 5. (`/design-preview` differs from itself between two runs of `main`; `/` at 375px once differed in glyph anti-aliasing only and matched on the next run.)
- **Flag on:** screenshots in `docs/archive/redesign/rebuild-phase-1/` (11 at 375px, 3 at 1440px).
- **Not verified:** any signed-in screen in a browser (no database here). `/life-kit` and `/dev/ui` render the same UI kits and matched. The 6x CPU throttle test does not apply (no new motion). Nothing was checked on a real phone.

## 5. Every new or changed line of Chinese (for Ryan to read aloud)

All of these exist only because the check now forbids 我們, emoji and the retired labels on these pages.

| Where | Was | Now |
| --- | --- | --- |
| Header and footer link, `/about` title and heading, `llms.txt` | 關於我們 | 關於錢途 |
| `/about`, `/teachers` heading | 聯絡我們 | 聯絡錢途 |
| `/about` | 歡迎寫信給我們。 | 歡迎寫信來。 |
| `/teachers` | 我們不收真實姓名、電話、email 或任何金融帳號。 | 錢途不收真實姓名、電話、email 或任何金融帳號。 |
| `/teachers` | 寫信給我們。 | 寫信來。 |
| `/signup` | 我們只存 Google… | 錢途只存 Google… |
| `/signup/google` | 但我們還沒看過這個帳號。 | 但錢途還沒看過這個帳號。 |
| `/partnerships` | 我們正在與… | 錢途正在與… |
| 投資 sim | 我們會給你一個「範圍」，而不是單一答案。 | 這裡給你的是一個「範圍」，不是單一答案。 |
| 投資 and 學貸 sims | ⚠️ before the disclaimer | removed |
| 租屋 sim | ✕ | × |
| Card carousel (screen reader only) | 上一張卡 / 下一張卡 | 前一張卡 / 後一張卡 |

`tests/teachers.test.ts` pins the teachers page copy; its two lines were updated to match.

## 6. Questions for the owners

1. **Sign `docs/brand.md`.** Both names are in the table at its top. It is not frozen until you do.
2. **`/about` speaks as the founders.** The 我們 rule now makes it say 錢途是兩個還在念高中的學生做的. Phase 3 puts your photo and two sentences "in their own words" there. Should the founders' two sentences be allowed to say 我們?
3. **Pills.** With the flag on, switches, chips and progress tracks have 4px corners, as 4.2 says. Look at the 人生 home on the preview and say if any of them should stay round.
4. **Decision 11** (學生永遠免費, drop 沒有廣告) has no phase. Phase 3 replaces the landing page; should Phase 3 also fix `/about` and `/privacy`?
5. **The two tests that fail without `NEXT_PUBLIC_LIFE_MAIN=1`.** Should `npm run test` set that variable itself, so `npm run check` passes on a clean checkout?

## 7. Owner's answers (Ryan, 2026-12-13)

1. Ryan signed `docs/brand.md`. Oliver signs separately; it is frozen once he does.
2. `/about` and the founders' two sentences may say 我們. The two founder paragraphs on `/about` are back to their original wording and `/about` is exempt from that one rule. The page title and nav label stay 關於錢途, and 聯絡錢途 / 歡迎寫信來 stay as changed.
3. Switches stay round: `--r-switch` keeps its pill with the flag on. The only sliding switch in the code is `ModeToggle` (shown only with `NEXT_PUBLIC_FLOW_V2=0`); on/off settings are native checkboxes, which the corners never touched. If a different control was meant, name it.
4. Decision 11 (學生永遠免費) is now written into Phase 3 in `docs/rebuild.md` for the landing page, `/about` and `/privacy`.
5. `npm run test` loads `tests/env.mjs`, which sets `NEXT_PUBLIC_LIFE_MAIN=1` unless the shell already set it. `npm run check` passes on a clean checkout.
