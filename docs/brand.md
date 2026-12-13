# 錢途 brand book

One page. Written in rebuild Phase 1 (2026-12-13) from `docs/rebuild.md` section 4.
**Frozen once both owners sign below.** After that, a change needs both owners (rulebook rule 8).

| Owner | Signed | Date |
| --- | --- | --- |
| Ryan | signed | 2026-12-13 |
| Oliver | not yet | |

The tokens are in `app/tokens.css`, the only token file. `scripts/check-design-static.mjs` enforces what a script can check; the rest is checked by eye against the banned list before a screen is called done.

Until Phase 9 the new look only applies with `NEXT_PUBLIC_TABS_V2=1` (the `[data-v2]` block at the end of `app/tokens.css`). Production keeps today's look until then.

## 1. Banned

A screen that has one of these is not done.

- A white rounded card on a pale grey page. Content sits on the page itself.
- A centred headline with three matching boxes under it.
- Every section built the same way with the same spacing.
- Everything fading up the same way on scroll.
- Gradients, glows, glass and soft drop shadows on public pages. Glass stays only on floating chrome inside the app.
- An icon standing in for content. No icon above a heading.
- Copy that could describe any product.

## 2. What carries a page

- **Real objects.** A pay slip, a LINE scam chat, a 發票, a card statement, an 悠遊卡 top-up, a phone bill, drawn by `DocArt`, `Payslip` and `PhoneNotice`. Large, at real proportions, tilted 1 to 3 degrees, sometimes cut off by the screen edge. No stock illustrations.
- **Type does the layout.** Headlines are large and on the left edge, never centred. A headline may run the full width and break mid-phrase. Big numbers are Barlow Condensed at a size that fills a phone's width.
- **Bands, not boxes.** A section is a full-width band of paper, ink or amber. Bands differ in height and layout on purpose. Inside a band: space and a 1px hairline, not a box.
- **Hand-made marks.** A circle round a number, a scribbled arrow, a highlighter stroke, a rubber-stamp date. SVG paths in `components/art/marks/`. At most two per screen.
- **The founders are real.** One real photo and two sentences in their own words, on the landing page and `/about`.

## 3. Colour

- **Ink and paper** do almost everything: `--ink`, `--ink-2`, `--ink-3`, `--paper`, `--surface`, `--hairline`.
- **One loud colour on public pages: amber, `--signal`.** It marks the one thing to do next and the one number to notice. Only one amber button is on screen at a time. The header never uses it.
- **Each course line keeps its own colour on its own pages only** (`lib/lines.ts`).
- **The four-colour metro stripe (`--stripe`) is the brand mark.** Once per page.
- **Light only.** No dark mode (decided 2026-10-24).
- No raw hex in a stylesheet or a component. Art files (`components/art`, the train, the 人生 room) are the exception.

### Money

Taiwan's stock apps show a rise in red and a fall in green; a Western app does the opposite. So money direction is never colour alone.

- A change in money shows a sign (+ or −), an arrow (▲ or ▼), and ink. `--delta-up` and `--delta-down` carry it in CSS; `lib/moneyDirection.ts` gives the sign and the arrow.
- Amber may mark the one change to notice.
- `--good` and `--bad` are for right and wrong answers and for status (an error, a finished step). Never for money.

## 4. Type and touch

- Text: Noto Sans TC. Numbers and English: Barlow. Signs and big numbers: Barlow Condensed. No other face.
- Weights: 400 text, 500 labels and buttons, 700 headings and key figures. No negative letter-spacing on Chinese.
- Reading text is 16px on a phone. Nothing a student reads is under 14px. A label is never under 12px (the check fails under 12px).
- Every tap target is at least 44px tall on a phone.

## 5. Shape

- Corners: **4px on small things, 8px on large ones.** A document has square corners, like paper.
- No pill shapes except the tab bar and a switch (a track with a thumb that slides, `--r-switch`). A circle (a dot, an avatar) is `50%`, not a pill.
- Every radius in a stylesheet is a `--r-*` token. A drawing that needs its own shape marks the line with an `art` comment.
- No soft shadows on public pages. Inside the app only something that floats (a sheet, a popover) casts one.

## 6. Motion

- Motion shows a consequence: money stacks or drains, a number counts to its value, a chat types itself, a deduction peels off a pay slip, a document slides onto the table.
- No decoration: no fade-up on every block, no parallax, no floating shapes.
- Budget: the landing page has five signature moments. An app screen has at most one.
- A landing scene pins while the scroll drives it, then lets go, in under two screen heights.
- A tap answers in 150 to 250ms. A consequence plays in 600 to 1200ms. Nothing blocks the next tap.
- Animate only `transform` and `opacity`. Test at 6x CPU throttle.
- Under `prefers-reduced-motion`, every scene shows its end state at once.

## 7. Voice

The way a 17-year-old would say it to a friend. Short. Concrete. A little dry.

| Do not write | Write |
| --- | --- |
| 提升你的財務素養 | 你第一份薪水會被扣掉多少？猜猜看。 |
| 了解詐騙的常見手法 | 時薪 800，只要借帳戶。你接嗎？ |
| 複利的力量超乎想像，你會後悔沒有更早開始 | 每天少喝一杯，到 22 歲是這麼多。 |
| 立即開始你的學習旅程 | 玩一局 |

- One sentence per game screen. A paragraph belongs in 課程.
- A headline is a question or a situation, never a topic.
- No lists of three adjectives. No 「不只是…更是…」.
- No 我們. No emoji. No 證書, 認證, 證照 or 資格. The two exceptions: `/about` and the founders' two sentences speak as 我們, and the privacy policy and the terms keep it until the lawyer's review.
- No fear, guilt or regret. Say what happened and stop.
- Metro words are decoration; the label says what the thing does (轉乘站 becomes 跨課主題). Course codes show only on `/teachers`.
- Ryan reads every new Chinese line out loud before it merges.

## 8. The header

One header for every public page: `components/site/PublicHeader.tsx`. Flat on the paper with a hairline under it, the stripe above it, the brand on the left, 登入 always visible on a phone.

## 9. Proposed revision (2026-12-13, not in force until both owners sign)

Ryan asked for a warmer, more product-like look the same day he signed sections 1 to 8. It is built behind `NEXT_PUBLIC_TABS_V2` in the `[data-v2]` block of `app/tokens.css`. Where it disagrees with the sections above, the sections above stand until both names are here.

| Owner | Signed | Date |
| --- | --- | --- |
| Ryan | asked for it in chat | 2026-12-13 |
| Oliver | not yet | |

What changes:

- **Colour (replaces section 3's palette).** Warm stone paper (`--paper`), white cards with a warm hairline, deep forest ink (`--ink`) for text and the main button. Jade (`--accent`, text in `--accent-ink`) marks the thing to do and the current tab. Amber (`--amber`, text in `--warn`) is for a warning. Coral (`--coral`, text in `--bad`) is for a wrong answer and for money going out. Link blue is gone.
- **Money (replaces "ink only").** Money out is coral, money in is jade, and both still carry the sign and the arrow, so colour is never the only signal. Open question: the invest screens, where Taiwan's apps show a rise in red.
- **Shape (replaces 4px and 8px).** 6px small, 10px and 12px large. A badge holding one figure or one word may be round (`--r-badge`).
- **Shadow (relaxes the ban).** A card sits on a hairline. One lifted thing per screen may cast `--e-lift` (the hero's pay slip, the sample question).
- **The mark.** `components/site/BrandMark.tsx`: a route climbing through two stations on a forest tile, beside the name in the sidebar and the phone header. The four-colour stripe stays above the phone header.
- **Unchanged:** the typefaces (no new font; figures are tabular everywhere), the banned list's other lines, motion, voice, the header.
