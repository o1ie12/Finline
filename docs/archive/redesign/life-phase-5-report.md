# 人生 Phase 5: polish, speed, accessibility

Branch `life/phase-5` (on top of `life/phase-4`). Everything here is behind `NEXT_PUBLIC_LIFE_MAIN`, except three small fixes that apply with the flag off too: two tap-target fixes on 課程 and the year-long cache for the character files.

## The first hour, played at phone size

`scripts/life-playthrough.mjs` plays the life through the real UI at 375×812 (touch, phone viewport) on the dev store:

- It signs up a throwaway student, makes a character and picks a school.
- It plays every high-school month and the bridge, tapping the one main button and the first choice it can afford.
- It stops when the adult month (`/turn`) is reached.
- Each chapter's station is a full lesson of its own (5–10 minutes, played and tested in 課程). The script opens it inside the life, marks it done in the dev store and comes back. The log says so.

The run is 225 taps from 16 to 22, with 0 page errors. For a real player that is roughly the first hour: about 1 to 2 minutes of taps plus ten stations. A station opens inside the life in 0.4–0.9 s on the dev server, a month takes 2 to 3 taps, and a chapter part 6 to 8. Log: `life-phase-5/playthrough-log.txt`.

### Where a player waited, read too much, or didn't know what to tap: all fixed

| Screen | Problem | Fix |
|---|---|---|
| First run, right after the character (owner, 2026-12-05) | The player was dropped straight into chapter 1's questions, before ever seeing their life. | New players land on the home screen with a welcome card: what the numbers are, what the phone does, that the blue button is always the next step, and that a chapter's first questions don't count. Its button opens chapter 1. |
| A month with a scam or money message | The chapter about the message opened **before** the message arrived (詐騙線 1 asked about a message the player hadn't seen). | Those parts open once the message is answered and hold the month's end (`after: "card"` in `chapters.ts`). 消費線 2 is now 「記下這個月的錢」 and 報稅線 1 is 「五月，報稅季」, so their titles match what has happened. Test: `tests/lifeStory.test.ts` (the scam chapter opens only after the card and blocks the month's end). |
| Chapter, after the first guesses | The score and 「開始：…站」 sat below three long explanations, off screen. | The page brings them into view after 送出, with no smooth scroll under reduced motion. |
| Chapter, first questions | Three questions before anything happens, with no word on why. | 「猜錯沒關係，這不算分。玩完這一章會再問一次。」 |
| Home, after a chapter in the middle of a month | The main button said 下個月 and opened a sheet whose button also said 下個月: two taps on the same word. | The main button says 「結算這個月」. |
| A finished part that isn't the last | 「這一段完成了」 and nothing about what comes next. | 「這一章的下一段，故事走到那裡就會出現。」 |
| Coming back on a birthday | The birthday recap opens on its own. Not a problem for players, but noted. | No change needed. |

### The look (owner's call, 2026-12-04)

The chunky game buttons and green read as another app's style. The 人生 screens now look like a professional course site:

- flat white buttons with a hairline edge
- one deep-blue main action (`#1f5fb8`, the site's info blue)
- quiz-style left-aligned answers with green and red results
- softer cards and left-aligned moments
- the site's own fonts (Noto Sans TC, Barlow)

Huninn read as childish (the site dropped it on 2026-10-24) and was one more download. It's removed from `/credits` and `docs/assets.md`. Text uses two weights (400, 700), so a phone fetches fewer font slices.

### Four people: two boys, two girls (owner, 2026-12-05)

Hiding the first character's long hair didn't make a boy. The owner wanted the full-body character kept, with a real choice of who it is. `public/life/people.riv` (83 KB, its URL versioned by a hash of its contents) has one artboard per person, put together from two Rive community files, both CC BY and credited on `/credits` and in `docs/assets.md`:

- **Body, bones and animations** (idle, wave on tap, a stressed pose): from "Interactive Duolingo Character" by baitangzi20041012. Its own head is hidden (alpha 0, including the mouth's animated color).
- **Heads**: Ana, Juan, Alicia and Ian from "Choose your character!" by anaruedalastra. Each head (without its torso) hangs on the body's head bone, so it moves with every animation.

The first screen asks 男生 or 女生 and offers two of each: 短髮 and 毛帽眼鏡, 捲髮 and 長髮. Each is shown full body on its option.

Changes to the art, all made once to the file:

- **Faces:** each jaw is rounder (bottom corner radius 18 → 62), so none matches the original.
- **Colours:** hands match each face, and tops match each shirt in Finline colours. Ian's skin is a warmer tone.
- **The guys:**
  - their own build: a broader, boxier chest, thicker arms and legs, straight trousers instead of flares (jeans and charcoal), and brown or dark shoes
  - a square stance: feet apart, torso upright
  - open eyes and a level smile: the heads' heavy eyelids are hidden, and the mouth, which the artist tilted about 36° into a smirk, is levelled
  - when stressed they idle instead of the hand-to-face pose
- **The girls** keep the artist's body and poses.
- **Removed:** nothing else from the second file is kept. Its selection screen, font, bodies and other artboards are gone, one of them a drawing of another app's mascot. A test checks for exactly the four artboards.

Both files are community art drawn in a Duolingo-like style. Neither is Duolingo's artwork.

The choice is a new optional `character` field on the avatar. A save from before it reads by its hair (short styles show Juan, the others Ana), so no migration is needed.

### The home, less plain, and a tour (owner, 2026-12-05)

- **Desktop:** from 1024 px the home is a dashboard (character left; money, skills and the main button beside it; phone and route below). Chapters put the part's intro on the left and the questions on the right; 練習 lists three across.
- **The life strip** at the top: 高中, 18 to 22, 出社會, a notch per month or year, a pin for now.
- **The character speaks** its mood in a bubble; the scene warms when money is tight.
- **Money is 淨資產**: one large figure, a bar of what it is made of (現金, 存款, 投資, 負債), then 緊急預備金 and 信用紀錄.
- **Skills are seals** (賺 管 借 守 長, one color each) with a meter of that skill's chapter parts: a skill goes up a level per part.
- **The phone is a handset** with the notices on its screen.
- **The tour** (`components/life/LifeTour.tsx`) replaces the welcome card: eight steps that light up each part, open on the first visit and from 「怎麼玩」; Esc or 跳過 closes it, and its last button opens chapter 1.

### A room behind the character, and a second pass on the look (owner, 2026-12-05)

- **The room** (`components/life/LifeRoom.tsx`) is drawn from where the player lives: their bedroom at home, the family living room, a dorm, a 雅房 or a 套房. It has floor tiles, a window with iron bars and AC units on the building across the lane, a wall calendar showing the game's month, and furniture. It is a flat background, not a character. The window follows the clock in Taipei (day, dusk, night with lit windows), and the light warms or dims with the mood. It counts as art for `check-design-static` (raw hex allowed; the emoji rule still applies).
- **Research pass** (design write-ups from Duolingo, Copilot Money, Monzo and Brilliant, Josh Comeau on shadows, Emil Kowalski on motion, and two YouTube critiques). Applied:
  - Shadows come from one light and are tinted blue, not grey, at two heights (`--life-shadow-card`, `--life-shadow-lift`). Only the next-step card and the money card sit high.
  - The skills are 印章 in one cinnabar ink (`--seal`), each pressed at its own slight angle, instead of five colours.
  - Net worth shows a small 「NT$」 beside a large figure; the bar's pieces have rounded ends. The money card is darker at its light corner, so its small text passes 4.5:1 (new pairs in `check:contrast`).
  - The stop you're on is a bigger station with a ring, like a transfer stop on the MRT map.
  - The phone's notices slide in a beat apart when the page opens (nothing under reduced motion).
- Not done, for a later pass: a stamp animation when a skill goes up, and redrawing the route as one continuous line.

### Unslop pass (owner, 2026-12-05: "looks like AI slop")

An audit of the whole site against the unslop checklist (by Damir Sokolovsky, CC BY 4.0) and about 35 sources on what reads as AI-made. Among them: Krebs's "Design slop" with its Show HN counts, the Impeccable rules, Vercel's interface guidelines, two YouTube critiques, and Taiwanese and Chinese articles on AI tells in Chinese text and type. Reddit refused automated reads.

Direction: a money course and a life for Taiwanese high-schoolers. Plain-spoken, exact, a little warm. Its world is the MRT, paper documents and the family flat. The room behind the character is the one bright thing on the home; everything around it is quiet. The signature is the line colors on routes and stations.

- **Type:** bold was everywhere (518 rules at 600 to 900, plus 415 Tailwind bold classes). Text is now 400 and 500 (Noto Sans TC already loads 500); hierarchy comes from size and color. Bold Han characters clog, and the Chinese sources single this out. Small labels lost their wide letter spacing and uppercase. Station signs and art keep theirs.
- **人生 home:** the title is 「{name}的人生」, not a greeting. Money is a plain card: a large figure, a two-tone bar, plain rows. The skills are the character in a quiet square, with no colors and no tilt. The next-step card lost its tint gradient and side stripe, and its chips became plain meta text. The phone's wallpaper gradient is a flat tone. The streak is text, with only the flame colored. Shadows are neutral again: a hairline and a small shadow, with one lifted card.
- **練習:** one list on one card (two columns on desktop), not twelve floating cards.
- **設定:** one list, a row per setting, one button style. The reset is the only red word.
- **Landing:** the hero's glass panel, tilted sign and floating ticket are gone; the departure board stands alone. The FL01–FL05 section numbers and the hero eyebrow are removed, and the headline has no closing 。.
- **課程目錄:** the four-color stripe across the top of the hero card is removed (colored top stripes on cards are a measured tell). The page-top stripe in the site header stays as the brand mark.

## Speed on a cheap phone

`scripts/life-perf.mjs` loads each page cold (no cache) three times on a production build (`NEXT_PUBLIC_LIFE_MAIN=1 next build && next start`). It uses Lighthouse's mobile throttle: 150 ms round trip, 1.6 Mbps down, CPU slowed 4×. It reports the median.

| Page | First paint | JS | CSS | Fonts |
|---|---|---|---|---|
| `/life/start` (first screen) | **0.99 s** (runs 0.98, 0.99, 1.04) | 321 KB | 173 KB | 148 KB |

Sizes are compressed, as sent. Fonts were 668 KB with four Noto weights; they're 148 KB with two.

- The signed-in home (`/life`) can't run on a local production build: the dev store is off in production (`lib/db.ts`). `/life/start` uses the same shell, character, CSS and JS chunks, and its server work is lighter (no save to read). Measure `/life` itself on the preview deployment with a test account.
- **Lazy loading.**
  - Each chapter is its own route, so its code loads only when it opens.
  - The character's runtime (`@rive-app/canvas`, a dynamic import) and its art load after first paint. The page is usable before the character appears; its space is reserved, so nothing jumps.
  - The runtime's wasm is the heaviest file on the page: 1 MB gzipped, about 5 s on slow 4G. It now has a versioned URL and a one-year immutable cache (`next.config.ts` headers; `lib/lifeCharacter.ts` `versioned`), so a phone downloads it once. A test fails if the runtime version or the file's hash drifts from the files.

## Accessibility

- **Tap targets.** The audit measures every interactive element on each screen of the playthrough.
  - 人生: nothing under 44 px. The only hits are the skip link and the swatches' visually hidden radio inputs; the swatch circles are 44×44.
  - 課程: the filter chips were 40 px and the line links 28 px. Both are now 44 px.
  - The adult month's 22 px checkbox sits inside a 44 px label.
- **Contrast.** `check:contrast` covers the new colors: white on blue (6.2:1), hovered (8.7:1), the picked option's text (7.6:1), and the right and wrong answers on their tints (5.4:1, 5.5:1). 68 pairs, 0 misses.
- **No sound.** There is no audio anywhere in 人生. Every result is in text.
- **Reduced motion.** Motion's `MotionConfig reducedMotion="user"` wraps every 人生 screen. Under reduced motion:
  - the character holds still
  - moments appear without movement
  - number tickers jump straight to the value
  - button presses and the after-guess scroll don't animate

## `daily_activity`

New months (`lifeAction`), chapter finishes (`chapterStep`) and adult turns (`/api/life-game/action`) each bump the day's count. The playthrough logged 44 actions for its day in the dev store.

## Screens

All at 375×812, in `life-phase-5/`:

| Shot | Screen |
|---|---|
| 01, 02 | first run: character, school |
| 01b, 01c | the four people: picking the second boy, then the second girl |
| 03 | the welcome card on the home screen |
| 04, 05 | chapter: first guesses, after 送出 |
| 06 | a station opened inside the life |
| 07 | part finished |
| 08 | home |
| 09-moment-0 to 3 | a month: payday and save-first, the phone-plan message, the month's end, home in the next month |
| 10 | the bridge: university or work |
| 11 | ready for adult life |
| 12 | the adult month (`/turn`) |
| 13 | 練習 |
| 14 | 課程 |

## Checks

`NEXT_PUBLIC_LIFE_MAIN=1 npm run check`: 250 tests pass; lint, types, contrast (68 pairs), design static, content and contract checks are clean. `check:names`: 0 hits. `NEXT_PUBLIC_LIFE_MAIN=1 npm run build` passes.

## Known gaps

- 勞保 part-time bracket (sources item 28): the 備註 still needs reading on bli.gov.tw.
- The signed-in `/life` hasn't been measured on a production build (see Speed).
- A guest's first guesses before the first chapter aren't stored (there is no account to store them in), so the guest's first chapter has no before-and-after score.
- The adult month is still the existing `/turn` screen in its own style. It's calm and close to the new look, but it isn't the 人生 kit.
- Not tested yet with students. The playthrough measures taps and waits, not whether a 16-year-old understands 扣繳憑單.

## What I'd build next

1. **Commission a few scene backgrounds** (room, dorm, first flat) as real artwork, so the home shows where the player lives.
2. **Move the adult month into the 人生 kit**: payday, bills and events as moments on the home, with `/turn` kept as a fallback.
3. **A 20-minute playtest** with five students on cheap Android phones, using the playthrough's screens as the script. Note where they hesitate.
4. **A teacher view of the life**: which chapters a class has reached, and the before-and-after scores per line (already in `line_tests` with `context: life`).
5. **Offline months.** The prologue's months are pure (`story.ts`), so a month could be played offline and sent when the phone reconnects.
