# Pre-pilot Phase 1: the landing sells 人生

Branch `fix/pre-pilot`, off `main` at e5f207e. Date 2026-12-05.

## What changed

- **Hero copy** (`components/landing/Landing.tsx`)
  - Headline: 「從 16 歲開始，過一次你的人生」.
  - Lede: 「打工領薪水、繳帳單、存錢、遇到詐騙訊息。你做的每個理財決定都會留下來，下個月、下一年都還在。」. It makes no outcome claims, and the course and unit counts are gone.
- **Main button**: 「開始你的人生」 → `/life/start`. Guests need no account; that page already sends a guest into chapter 1's open station.
  - The note beside it: 「免費 · 不用註冊就能玩第一章」.
- **Courses link**: a secondary link, 「只想上課？看課程目錄」 → `/lines`.
- **The game in the hero** (`components/landing/LifePreview.tsx`, new, plus `lifePreview.module.css`). It uses only existing pieces and draws no new art.
  - The 人生 home's room (`LifeRoom`, bedroom) with the Rive character (`LifeCharacter`, default avatar, calm idle).
  - The payday bank notice (`PhoneNotice`). Tapping it goes to `/life/start`.
  - The weekend job's pay slip (`Payslip`), opening line by line. Its numbers come from `partTimeSlip(PART_TIME.hoursPerMonth)`, the same function the game pays with. It will change by itself when Phase 2 fixes the payroll.
  - A caption under it: 「人生第一章的畫面。工時是示意，時薪和扣款照 2026 年的規定。」
- **Lazy-loaded character**: it mounts only after the page's `load` event and an idle callback (2.5 s timeout). First paint is text plus the room's inline SVG, and a fixed box holds the character's space so nothing shifts.
- **Departure board removed from the hero.** It was a course table and now lives nowhere. The course cards (「從核心課程開始」), 先做一題看看, 這裡不是美國 and the fare gate stay in place below the hero. 練習 and 課程 are untouched.
- **Hero h1 size**: 4.875rem → 4rem on desktop, and 3rem → 2.625rem on phones. Each seven-character line then stays on one line. This is the only style change outside the new hero picture.
- **Title and description** (`app/(site)/page.tsx`)
  - Title: 「錢途 Finline | 從 16 歲開始，過一次你的人生」.
  - Description: 「錢途是給台灣高中生的免費理財遊戲。從 16 歲開始過一次人生：打工領薪水、繳帳單、存錢、遇到詐騙訊息，每個決定都會留下來。也可以只上理財課程。」

## Checked

- **先做一題看看**: it still shows 職涯線's 雲朵行銷公司 pay slip. `components/documents/Payslip.tsx` gets every deduction from `payslipFor()` in `lib/lifeGame/payroll.ts`, so the document updates with Phase 2.
  - Whether that question's stored answer is computed or typed is Phase 2's job (spec item 2.4).
- **`/life/start` in production**: it returns 200 today, so the flag is on there.
- **Checks**
  - `npm run check`: 250 pass, 0 fail. Content: 0 errors. Contrast: 78 pairs, 0 misses. Design-static: 0.
  - `npx tsc --noEmit`: clean.
  - `npx eslint .`: the same 5 errors as before (life/page, LifeRoom, LifeTour, db.ts), none new.
  - `npm run build`: passes (`/` static, `/life/start` dynamic).

## Not sure about (your call)

1. **Site-wide defaults still describe the course.** `app/layout.tsx` has `DESCRIPTION` and `OG_TITLE` saying 「給台灣高中生的免費理財課」 and 「12 門課、54 個單元」. These are the defaults for every other page and for share cards. I changed only the landing's own metadata. Say if the site-wide ones should lead with 人生 too.
2. **The departure board** is gone, not moved lower. It only listed course stations, and the course cards below already do that job.
3. **The pay slip in the hero is the part-time one** (40 h × NT$196 = NT$7,840; 勞保 278 on the part-time 11,100 bracket; 健保 0, with parents).
   - That's what a 16-year-old in chapter 1 actually sees.
   - The 11,100 part-time bracket is marked "to verify for 2026" in `docs/sources.md` item 28. Phase 2 verifies it against the official table.
4. **The character shows up late on a slow phone** (after load and idle). The room, the notice and the slip are there at first paint.

## Test in 5 minutes

1. Open `/` logged out at a phone size. The headline is 「從 16 歲開始，過一次你的人生」, and below the button are the room, the bank notice and the pay slip.
2. Wait a moment: the character appears in the room without moving anything else.
3. Press 「開始你的人生」: you land on 開始你的人生 (character, nickname, school) with no sign-up.
4. Press 「只想上課？看課程目錄」: you land on `/lines`.
5. Scroll: 先做一題看看 still works (pick an answer, 對答案). The course cards and the fare gate are unchanged.
6. The browser tab reads 「錢途 Finline | 從 16 歲開始，過一次你的人生」.

## Screenshots

- `pre-pilot-1/landing-390.png` (390×844, full page)
- `pre-pilot-1/landing-1440.png` (1440×900, full page)

Taken from the production build (`next start`, dev store) with headless Chrome. `npm run check:screens` walks only signed-in screens and has no landing step, so it can't produce these.
