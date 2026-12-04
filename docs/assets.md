# Assets

Every third-party asset the site ships. Allowed: CC0, MIT, SIL OFL, CC BY
(credited on `/credits`). Not allowed: NC, ND, unclear licenses, "free for
personal use", art taken from other games or apps. The list the site shows is
`lib/credits.ts`; keep the two in step.

| Asset | Used for | Author | Source | License | Added |
|---|---|---|---|---|---|
| Interactive Duolingo Character (`public/life/character.riv`) | The 人生 character | baitangzi20041012 (Rive community) | https://rive.app/marketplace/15790-29762-interactive-duolingo-character/ | CC BY (as stated on the page) | 2026-12-03 |
| jf open 粉圓, served by Google Fonts as "Huninn" | 人生 game text | justfont | https://github.com/justfont/open-huninn-font | SIL OFL 1.1; its LICENSE says the Hanzi derive from Kosugi Maru under Apache-2.0 (owner to confirm, see the Phase 1 report) | 2026-12-04 |
| Phosphor Icons (`@phosphor-icons/react`) | 人生 icons, the only icon set in `components/life` | Phosphor Icons | https://github.com/phosphor-icons/react | MIT | 2026-12-04 |
| Rive runtime (`@rive-app/canvas`, `public/life/rive*.wasm`) | Plays the character | Rive | https://github.com/rive-app/rive-wasm | MIT | 2026-12-04 |
| Motion (`motion`) | Interface animation | Motion | https://github.com/motiondivision/motion | MIT | 2026-12-04 |

## Notes

- The character is the artist's self-portrait drawn to Duolingo's public
  illustration guidelines, not one of Duolingo's characters. We recolor it per
  student (`lib/lifeCharacter.ts`) and credit the change on `/credits`.
- `public/life/rive.wasm` and `rive_fallback.wasm` are copies of the installed
  `@rive-app/canvas` files so nothing loads from a CDN;
  `tests/lifeCharacter.test.ts` fails if they drift from the installed version.
