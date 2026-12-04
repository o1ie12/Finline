# 人生 build, Phase 1 report: art and UI foundation (2026-12-04)

Branch `life/phase-1`, off `origin/main` at `c799d18`. Everything is behind
`NEXT_PUBLIC_LIFE_MAIN` (`lib/flags.ts` `LIFE_MAIN`): on for Vercel preview
builds, off for production (`next.config.ts`); an explicit value wins.

## What I built

- **The character** (`components/life/LifeCharacter.tsx`, `lib/lifeCharacter.ts`).
  The art is the owner's pick: the CC BY Rive file "Interactive Duolingo
  Character" by Rive user baitangzi20041012. It's the artist's own
  self-portrait drawn to Duolingo's public illustration guidelines; I used
  the artist's file and didn't copy any Duolingo character. Nothing is drawn
  in code.
  - Customizing: the file has one body, face and outfit shape, so students
    choose colors (skin, hair, top) and earrings on or off.
    `recolorRig` rewrites the artist's color values before the file reaches
    the runtime, and only after checking each byte still holds the expected
    color.
  - Moods: calm runs the artist's state machine (blinks, tap to wave);
    tense holds `idle`; stressed plays `attention`. RULE 6 holds: the inputs
    are the chosen parts and mood only (`tests/lifeCharacter.test.ts`).
  - Old avatars: `students.avatar` is unchanged. Skin tone, hair color and
    outfit color carry over exactly; hair style, face and outfit style stay
    in the data but this rig can't show them. A new optional `accessory`
    field defaults to none, so every old save still parses.
  - With the flag on, `components/avatar/Avatar.tsx` renders this character
    for the front view (same props); the train ride keeps the drawn back view
    because the rig has no back.
  - The wasm is self-hosted (`public/life/rive*.wasm`, a test keeps it in
    step with the installed runtime); nothing loads from a CDN.
- **Game UI kit** (`components/life/ui/`): tap button with a real pressed
  state (sinks 4 px onto its edge, 150 ms), card, bottom sheet (drag down,
  Escape, scrim, focus handling), stat chip, number ticker (counts over
  300 ms, colored by direction), phone notification, full-screen moment card,
  plus the pay slip (`components/life/Payslip.tsx`) and color swatches.
  Tokens in `components/life/ui/life.css` only; `check-design-static` now
  covers `components/life` and `app/life-kit`.
- **Icons:** Phosphor only (`components/life/ui/icons.ts`).
- **Type:** jf open 粉圓 for game text (Google Fonts "Huninn",
  unicode-range subsets, loaded without blocking paint). Course reading keeps
  the site fonts.
- **Motion:** `motion` (MIT), `MotionConfig reducedMotion="user"` around every
  life screen; reduced motion turns movement off.
- **Licenses:** `docs/assets.md` and `/credits` (from `lib/credits.ts`,
  linked in the footer). A test checks every credit's license is allowed and
  listed in `docs/assets.md`.
- **Screens:** `/life-kit?s=…` shows every piece, one phone screen each.
  `check:screens` captures life screens at 390×844 and 360×740 (`LIFE=1`, or
  `ONLY=life` for just those; `PW_CHANNEL=chrome` uses installed Chrome).

## Migrations to run

None.

## Skipped, or not sure

- **Font license, your call.** jf open 粉圓's repo says the font is OFL, but
  its Chinese characters derive from Kosugi Maru under **Apache-2.0**, which
  isn't on the allowed list. Apache-2.0 is permissive (attribution, no NC/ND).
  If you want only OFL, the swap is 源泉圓體, self-hosted; change
  `LIFE_FONT_HREF` in `LifeShell.tsx`.
- **The CC BY version** isn't stated on the Rive page beyond "CC BY". The
  credit links CC BY 4.0.
- **Hairstyles and faces**: one rig, so one hairstyle and one face for
  everyone. A second rig (or a commissioned layered one) would fix it;
  `lib/lifeCharacter.ts` is where it plugs in.

## Test on a phone in 5 minutes

Open the Vercel preview, go to `/life-kit`, tap through the tabs:
角色 (pick colors, tap the character to wave, try the moods), 按鈕 (press and
hold), 數字 (tap the two buttons and watch the numbers count), 手機, 抽屜
(drag it down), 大時刻.

## Screenshots

390×844, then 360×740, in `life-phase-1/`:

| | |
|---|---|
| ![](life-phase-1/life-390x844-kit-character.png) | ![](life-phase-1/life-390x844-kit-buttons.png) |
| ![](life-phase-1/life-390x844-kit-money.png) | ![](life-phase-1/life-390x844-kit-phone.png) |
| ![](life-phase-1/life-390x844-kit-sheet.png) | ![](life-phase-1/life-390x844-kit-moment.png) |
| ![](life-phase-1/life-360x740-kit-character.png) | ![](life-phase-1/life-360x740-kit-moment.png) |

## Checks

- `npm run check`: 236 tests pass, 0 fail; contract, content (0 errors),
  contrast and design checks pass.
- `ONLY=life npm run check:screens`: 12 screens, all fit, 0 page errors.
- `npm run build`: see the final report (run on the stacked branches).
