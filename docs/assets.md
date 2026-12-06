# Assets

Every third-party asset the site ships. Allowed: CC0, MIT, SIL OFL, CC BY
(credited on `/credits`). Not allowed: NC, ND, unclear licenses, "free for
personal use", art taken from other games or apps. The list the site shows is
`lib/credits.ts`; keep the two in step.

| Asset | Used for | Author | Source | License | Added |
|---|---|---|---|---|---|
| "Interactive character" (in `public/life/people.riv`) | The 人生 characters' body and animations | baitangzi20041012 (Rive community) | https://rive.app/marketplace/15790-29762-interactive-duolingo-character/ | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) | 2026-12-03 |
| Choose your character! (in `public/life/people.riv`) | The four 人生 characters' heads | anaruedalastra (Rive community) | https://rive.app/marketplace/22316-41815-choose-your-character/ | CC BY (as stated on the page) | 2026-12-05 |
| Phosphor Icons (`@phosphor-icons/react`) | 人生 icons, the only icon set in `components/life` | Phosphor Icons | https://github.com/phosphor-icons/react | MIT | 2026-12-04 |
| Rive runtime (`@rive-app/canvas`, `public/life/rive*.wasm`) | Plays the character | Rive | https://github.com/rive-app/rive-wasm | MIT | 2026-12-04 |
| Motion (`motion`) | Interface animation | Motion | https://github.com/motiondivision/motion | MIT | 2026-12-04 |
| Noto Sans TC (Google Fonts, runtime CSS) | Every Chinese character on the site | Google, Adobe | https://fonts.google.com/noto/specimen/Noto+Sans+TC | SIL Open Font License 1.1 | 2026-12-05 |
| Barlow, Barlow Condensed (`next/font/google`) | Latin letters and numbers; the MRT station signs | Jeremy Tribby | https://github.com/jpt/barlow | SIL Open Font License 1.1 | 2026-12-05 |
| IBM Plex Mono (`next/font/google`) | Ledger amounts | IBM | https://github.com/IBM/plex | SIL Open Font License 1.1 | 2026-12-05 |

## Notes

- `people.<hash>.riv` (`lib/lifeCharacter.ts` RIG.src) combines the two files above, once, before it was committed.
  It has one artboard per person (Ana, Juan, Alicia, Ian). Each is the first
  file's body, bones and animations with its own head hidden, and that
  person's head from the second file on the head bone. Changes: the heads'
  jaws are rounder (corner radius 18 → 62); backgrounds, tops and hands are
  repainted to match each head; Ian's skin is a warmer tone; the two boys
  have open eyes (the heads' eyelids hidden) and a level smile (the tilted
  mouth levelled), and a broader chest, thicker arms and legs, straight trousers (jeans,
  charcoal) and their own shoes, and stand square (feet apart, torso upright). Nothing else from the second file
  is kept: its selection screen, font, bodies and other artboards (one a
  drawing of another app's mascot) are gone. Both files are the community
  artists' own drawings. /credits names the first file "Interactive
  character"; its page address is the artist's own and is linked as is.
  `tests/lifeCharacter.test.ts` checks the file holds exactly the four
  artboards.
- `public/life/rive.<hash>.wasm` and `rive_fallback.<hash>.wasm` (names carry a content hash, A4.5) are copies of the installed
  `@rive-app/canvas` files so nothing loads from a CDN;
  `tests/lifeCharacter.test.ts` fails if they drift from the installed version.
