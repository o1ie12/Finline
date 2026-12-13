# The 2026-12-13 look, batch 1

Branch `claude/kind-lovelace-602stl`, PR #32. Behind `NEXT_PUBLIC_TABS_V2`; with the flag off nothing changes.

## What was asked

Ryan: "redesign the whole web app to make it look highly professional", with a brief: warm stone canvas, white cards with a warm border, forest or slate ink, jade accent, amber and coral as second accents, an anchored hero stack, coloured pay slip math, a quiet second link, a brand mark, comparison cards that read as two things, tabular figures. Order: shell and the most-seen screens first.

## What was built

- **Palette, corners, elevation**: the `[data-v2]` block of `app/tokens.css` (and `[data-v2] .life`). Every screen picks it up, including the ones not yet looked at.
- **Shell**: `BrandMark` in the sidebar and the phone header; the current tab is a jade tint with a jade bar (desktop), a forest pill (phone).
- **Landing**: room, bank notice and pay slip in one panel; the notice slides in once; deductions in coral with their minus sign, net pay in a jade badge; 只想上課 is quiet text with an underline on hover; course cards lift on hover.
- **Sample question**: each job is a card with a bar on top (A jade, B amber); answers get a jade edge on hover and a jade tint when picked.
- **Sims** (`PlatformPanel`): flat forest panel, no gradient.
- 遊戲, sign-up, the catalogue and the course page took the tokens and needed nothing else in this batch.

## Not done from the brief, and why

- **Inter or JetBrains Mono**: a new font is on the ask-first list. Figures are tabular on the faces already loaded.
- **Hover border on the job cards**: they are not buttons; the answers under them are. A hover cue on something that does nothing is a lie. The answers have it.
- **Navbar at 1200px**: that is the old header. With the flag on there is a sidebar (desktop) and a phone header.
- **Redrawing the character**: it is a Rive rig, not an SVG in the repo. Needs the source file and its own job.
- **`#059669` as text**: 3.8:1 on white. Text uses `#047857` (5.5:1); `#059669` is for fills and marks.

## Checks

- `npm run check` passes: 460 tests, check-content, check-contrast (112 pairs, 34 new for this palette, 0 misses), check-design-static 0 problems. `tsc` clean.
- `tests/rebuildBrand.test.ts` pinned 4px/8px corners and ink money. It now pins the revision (6/10/12px, coral and jade with the sign) and that no token is declared twice in the block. Same test, new values; nothing deleted.
- Screenshots at 375 and 1440, 2x: `docs/archive/redesign/look-2026-12-13/`.

## Not verified

A real phone. The flag-off site by eye (every style is under `[data-v2]`; the three TSX changes are flag-gated or an inert attribute). 人生, 設定, 組隊, the module player, teachers and class mode in the new palette: they inherit the tokens and have not been looked at. Reduced motion on the notice. A production build with the flag on.

## New Chinese lines

- 全螢幕
- 離開全螢幕

## Questions

1. Oliver's yes on `docs/brand.md` section 9. Until then this cannot go on in Production.
2. Invest screens: Taiwan shows a rise in red. Jade up and coral down there, or ink as before?
3. The four-colour stripe above the phone header next to the new mark: keep or drop?
4. The room art and the phone-app tiles are still cool blue-grey. Recolour in the next batch?

## Follow-up the same day: tabs on 人生, and 全螢幕

Ryan: "once you go into life the tab dissapears i dont want that make it so theres a full screen option".

- `/life/start` (the first-run screen) had no tab frame. With the flag on it now sits in `TabFrame`, for a visitor and a student.
- `components/life/FullScreen.tsx`: a 全螢幕 button on the first-run screen and on the 人生 home. It hides the tabs, a visitor's header and the home's own left card, and asks the browser for real full screen where there is one (an iPhone has none; the tabs still go). 離開全螢幕 or Esc brings them back. Nothing is stored: a reload or leaving 人生 resets it.
- Checked in the browser at 375 and 1440: tabs present on `/life/start` and `/life`, gone in full screen, back after leaving it and on `/games`. A month's sheet opens over the home in both modes.
- Not verified: a real phone; real browser full screen (headless Chromium refuses it, so only the tab hiding was seen).
- Screenshots: `life-start-*`, `life-*`, `life-full-*` in the same folder.

## Follow-up: the 人生 first-run screen gets the game's picture

Ryan sent the landing's hero panel: "life tab on open should have graphic like this its hella plain right now".

- `/life/start` (what a visitor sees when they open 人生) now shows the same panel as the landing: the room, the bank notice, the pay slip (`LifePreview`, new `avatar` and `compact` props). The character in the room is the one being picked, and changes as you pick.
- Desktop (1100px and up): the form on the left, the panel on the right. Narrower: the room and the notice above the form; the pay slip and the caption wait for a wider screen so the form stays near the top.
- The form's own small character is gone with the flag on (it stands in the room now).
- No new Chinese lines. Screenshots: `life-start-375.png`, `life-start-1024.png`, `life-start-1440.png`, `life-start-2-1440.png`.
- Not verified: a real phone; the 人生 home itself is unchanged (it is already the room).
