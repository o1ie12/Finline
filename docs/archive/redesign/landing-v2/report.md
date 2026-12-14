# Landing v2 (the motion landing), 2026-12-13

Branch `feat/landing-v2`. Built from the spec "Finline landing v2 (motion landing): build spec for Claude Code" and the prototype in `docs/landing-v2-prototype/` (kept for reference, not shipped, not imported).

## Switches

- `NEXT_PUBLIC_LANDING_V2` (`lib/flags.ts` `LANDING_V2`): `next.config.ts` makes it `1` on preview builds and `0` on production unless it is set. On, it takes the signed-out `/` over; signed-in students keep their home. It wins over `NEXT_PUBLIC_LANDING_SPLIT`: `proxy.ts` sets no `fs_v` cookie while it is on.
- `NEXT_PUBLIC_VOICES_PLACEHOLDERS=1` shows the placeholder quotes, never when `VERCEL_ENV=production` (`SHOW_PLACEHOLDER_VOICES`, read on the server).

## Where things are

- `components/landingV2/LandingV2.tsx`: the page (own header and footer). `SiteHeader`/`SiteFooter` carry `data-site-chrome` and step aside on this page only (`tokens.css`).
- `motion/`: `plateau.ts` (pure math, tested), `MotionProvider.tsx` (Lenis + ScrollTrigger, `goTo`), `lock.ts` (wheel/touch/keys while a scene waits for an answer; Esc and focus leaving skip), `Nudge.tsx` (the ghost finger).
- `sections/`: the ten scenes in page order. `heroWalk/scene.ts` is the three.js desk, loaded after the fonts; without WebGL the page reads the same.
- `tokens.css`: every `--lv-*` colour. `landingV2.module.css`: the styles.
- Events: `lib/events.ts` (11 names, spec section 9) through `lib/landingEvents.ts`. No nickname or free text in any event.
- The boarding card keeps the nickname in sessionStorage `finline:nickDraft`; `SignupForm` fills it in once.

## Verified

- 1440×900 and 390×844 in the browser on the file store: every pin, the offer lock and answer, all five playtests (wrong scroll nudges), the ring spin and skip, the card nickname into `/signup`. Screenshots in this folder.
- Fixed while checking: missing CSS classes threw inside a scroll callback (now a test), a CSS reset outranked component margins, the hero button jump got caught by the offer lock, the taxed figure's band seams.
- Not verified: the reduced-motion path in a browser (code path only), Lighthouse, Playwright.

## Second pass: the real-material pass (2026-12-14)

The owner found the first build fake and cartoonish. What changed:

- **Hero.** The grid floor of flat cards became one long desk under one desk lamp that moves with the walk (`heroWalk/scene.ts`): a matte laminate with a faint mottle, soft shadows, a contact shadow under every object, fog into the page color. The objects lie on the desk: paper sheets that curl, an open 存摺 on its cloth cover, a week of 手搖 stickers, and three phones with a lit screen under glass. The camera looks down at them from the side. The first screen already shows the passbook beside the headline.
- **Documents.** `heroWalk/atlas.ts` draws each one as the real paper or screen: the passbook's dot-matrix rows under 日期/摘要/支出/存入/結餘 (money in or out by column, not by color), a thermal 電子發票證明聯 with its period, number and two QR codes, the pay slip torn off a roll, the 電信 bill with the three store barcodes, the landlord's receipt book in blue ballpoint, bank letters with a seal, a glossy shop flyer, and LINE-style chats on phones with no app logo.
- **Interface, halved.** Removed: the custom cursor, the top progress bar, the age bar, the ghost finger's amber dot (now a quiet ring), the playtest frame's crop marks, the deduction pills (now ledger rows). The header is a plain glass bar instead of a difference-blend.
- **Type.** Numbers are Geist instead of Barlow Condensed; every weight is one step lighter (900 to 700, 800 to 600); buttons are 12px-radius, not pills.
- **Card.** The boarding card has a brushed sheen, an edge highlight and a real drop shadow.

Checked at 1440×900 and 390×844 in the browser; `npm run check` 450 pass; design static 0 problems.
