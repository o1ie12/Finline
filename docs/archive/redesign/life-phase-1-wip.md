# 人生 Phase 1, work in progress (2026-12-03)

Branch `life/phase-1` off `origin/main` (c799d18). Not finished; no PR yet.

## Decided by the owner
- Character: the CC BY Rive file "Interactive Duolingo Character" by Rive user
  baitangzi20041012 (https://rive.app/marketplace/15790-29762-interactive-duolingo-character/),
  license CC BY per the page, updated 2025-01-05. It is the artist's own
  self-portrait in Duolingo's illustration style, not Duolingo's art. Credit it
  on `/credits`. Saved as `public/life/character.riv` (26,844 bytes, runtime v7).
- "Build" = go ahead with Phase 1 using the recommended defaults from
  `docs/plan-life.md` §7 where a decision is still open.

## The rig (found by rendering each color in green)
- Artboard `Artboard`, state machine `State Machine 1`, one input `Click`
  (trigger). Animations: `idle`, `attention`, `wave`.
- Colors are SolidColor `colorValue` (property key 37, uint32 stored B,G,R,A).
  The byte offsets below are where a color's B byte starts.
  - skin `#FAB8A8`: 30 offsets (all of them; recolor all)
  - nose/blush `#E4806F`: 5
  - top `#FDBC55`: 18
  - shoes `#FB4D23`: 8
  - earrings `#FF7A2F` and `#4D72F4`: 8 each
  - eyes `#433A3A`: 8
  - hair `#231525`: 2727, 2786, 3414, 3473, 3532, 3591, 3650, 3709
  - pants `#231525`: 446, 775, 1078, 1156
  - `#231525` at 514 and the 38 offsets above 17000: no visible change in any
    animation; leave them.
- Recolor = patch those bytes before handing the buffer to Rive (`useRive({ buffer })`),
  checking each offset still holds the expected color first.
- Only colors can change: one hairstyle, one face, one outfit shape. Old
  avatars map skin tone → skin, hairColor → hair, outfitColor → top; hair
  style, face and outfit style can't be shown. Say so in the report.
- Mood: no face states in the file. Plan: calm → `idle`, tense/stressed →
  `attention`, tap → `Click`.

## Packages added (package.json)
`@rive-app/react-canvas` 4.42.0 (MIT), `motion` 14.14 (MIT),
`@phosphor-icons/react` 2.1.10 (MIT). Rive loads its wasm from a CDN by
default: self-host `node_modules/@rive-app/canvas/rive.wasm` under
`public/life/` and call `RuntimeLoader.setWasmUrl`, with a test that the copy
matches the installed version.

## Font
jf open 粉圓 is on Google Fonts as "Huninn" (load it like `components/FontLink.tsx`).
License: OFL, but the repo's LICENSE says its Hanzi derive from Kosugi Maru
under Apache-2.0, which isn't on the allowed list. Ask the owner; the pure-OFL
alternative is 源泉圓體 (self-hosted).

## Still to do
1. `LIFE_MAIN` in `lib/flags.ts`; `next.config.ts`: `NEXT_PUBLIC_LIFE_MAIN ??
   (VERCEL_ENV === "preview" ? "1" : "0")`.
2. `lib/lifeCharacter.ts` (recolor + avatar mapping, with tests) and
   `components/life/LifeCharacter.tsx`; behind the flag, `Avatar.tsx` renders
   it for the front view (same props; RULE 6 test).
3. `components/life/ui/`: tap button, card, bottom sheet, stat chip, number
   ticker, phone notification, moment card; Phosphor icons; motion with
   reduced motion respected; tokens only.
4. `/life-kit` gallery (404 when the flag is off), screen by screen so each fits.
5. `docs/assets.md`, `/credits`, check:screens at 390×844 and 360×740.
6. `npm run check`, `npm run build`, report with screenshots, push, PR.
