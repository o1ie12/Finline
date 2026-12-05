# Assets

Every third-party asset the site ships. Allowed: CC0, MIT, SIL OFL, CC BY
(credited on `/credits`). Not allowed: NC, ND, unclear licenses, "free for
personal use", art taken from other games or apps. The list the site shows is
`lib/credits.ts`; keep the two in step.

| Asset | Used for | Author | Source | License | Added |
|---|---|---|---|---|---|
| Choose your character! (`public/life/people.riv`) | The four 人生 characters | anaruedalastra (Rive community) | https://rive.app/marketplace/22316-41815-choose-your-character/ | CC BY (as stated on the page) | 2026-12-05 |
| Phosphor Icons (`@phosphor-icons/react`) | 人生 icons, the only icon set in `components/life` | Phosphor Icons | https://github.com/phosphor-icons/react | MIT | 2026-12-04 |
| Rive runtime (`@rive-app/canvas`, `public/life/rive*.wasm`) | Plays the character | Rive | https://github.com/rive-app/rive-wasm | MIT | 2026-12-04 |
| Motion (`motion`) | Interface animation | Motion | https://github.com/motiondivision/motion | MIT | 2026-12-04 |

## Notes

- `people.riv` is the artist's file changed once, by hand, before it was
  committed: only the four people (Ana, Juan, Alicia, Ian) are kept; the
  selection screen, its font and the other artboards (one of them a drawing of
  another app's mascot) are removed; each face's bottom corners are rounder
  (18 → 62); backgrounds and tops are repainted in Finline's colors. The
  changes are credited on `/credits`. `tests/lifeCharacter.test.ts` checks the
  file holds exactly those four artboards.
- Replaced 2026-12-05: "Interactive Duolingo Character" (baitangzi20041012,
  CC BY), which read as Duolingo's style. Its file is gone from `public/`.
- `public/life/rive.wasm` and `rive_fallback.wasm` are copies of the installed
  `@rive-app/canvas` files so nothing loads from a CDN;
  `tests/lifeCharacter.test.ts` fails if they drift from the installed version.
