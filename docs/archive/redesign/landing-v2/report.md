# Landing v2 (the motion landing), 2026-12-13

Branch `feat/landing-v2`. Built from the spec "Finline landing v2 (motion landing): build spec for Claude Code" and the prototype in `docs/landing-v2-prototype/` (kept for reference, not shipped, not imported).

## Switches

- `NEXT_PUBLIC_LANDING_V2` (`lib/flags.ts` `LANDING_V2`): `next.config.ts` makes it `1` on preview builds and `0` on production unless it is set. On, it takes the signed-out `/` over; signed-in students keep their home. It wins over `NEXT_PUBLIC_LANDING_SPLIT`: `proxy.ts` sets no `fs_v` cookie while it is on.
- `NEXT_PUBLIC_VOICES_PLACEHOLDERS=1` shows the placeholder quotes, never when `VERCEL_ENV=production` (`SHOW_PLACEHOLDER_VOICES`, read on the server).

## Where things are

- `components/landingV2/LandingV2.tsx`: the page (own header, footer, progress bar, cursor). `SiteHeader`/`SiteFooter` carry `data-site-chrome` and step aside on this page only (`tokens.css`).
- `motion/`: `plateau.ts` (pure math, tested), `MotionProvider.tsx` (Lenis + ScrollTrigger, `goTo`), `lock.ts` (wheel/touch/keys while a scene waits for an answer; Esc and focus leaving skip), `Nudge.tsx` (the ghost finger).
- `sections/`: the ten scenes in page order. `heroWalk/scene.ts` is the three.js floor, loaded after the fonts; without WebGL the page reads the same.
- `tokens.css`: every `--lv-*` colour. `landingV2.module.css`: the styles.
- Events: `lib/events.ts` (11 names, spec section 9) through `lib/landingEvents.ts`. No nickname or free text in any event.
- The boarding card keeps the nickname in sessionStorage `finline:nickDraft`; `SignupForm` fills it in once.

## Verified

- 1440×900 and 390×844 in the browser on the file store: every pin, the offer lock and answer, all five playtests (wrong scroll nudges), the ring spin and skip, the card nickname into `/signup`. Screenshots in this folder.
- Fixed while checking: missing CSS classes threw inside a scroll callback (now a test), a CSS reset outranked component margins, the hero button jump got caught by the offer lock, the taxed figure's band seams.
- Not verified: the reduced-motion path in a browser (code path only), Lighthouse, Playwright.
