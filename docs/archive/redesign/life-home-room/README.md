# 人生 home: the room as the page (2026-12-06)

The /life home rebuilt from the owner's 合併版 mockup. It replaces the desktop dashboard.

## What is on screen

- **Desktop (≥1024).** The room fills the page (`LifeRoom fit="wide"`). On it float three cards and a bar:
  - **Left card:** brand, profile (head, nickname, time and age, mood word), the tabs, 五個能力, 使用說明 and 設定.
  - **Wall text:** greeting by Taipei time, the age, the place, the birthday line, and the 章節 / 走完的路線 / 徽章 / 連續 stats.
  - **Right card:** 通知 (waiting rows, then answered decisions, faded, six rows at most), with 錢 at the bottom.
  - **Bottom bar:** the next step. Below it, the lesson offer or the 之後 line.
- **Phone.** One column of white cards: scene, next step, 通知, 錢, 生日站, 五個能力, 章節路線.

## Data (pure, tested)

- `lifeView` adds three fields:
  - `years`: one per birthday, from `story.recaps`.
  - `recent`: the last three decisions.
  - `upcoming`: the next two unopened parts in trigger order. Hidden and optional chapters are never listed. In working life a part is labelled by its month (第 n 個月).
- `lib/lifeGame/birthdayLine.ts` builds the stations and fits them to the room the line has. The years ahead are dropped first, then the oldest years.
- Tests: `tests/lifeHome.test.ts` (9). `tests/phaseE.test.ts` and `tests/groups.test.ts` now check the new structure.

## Rules kept

- A birthday's change is plain ink with a real minus sign, never red or green. Debt in the money bar is light grey.
- The room and the person never read money (RULE 6). The mood changes only the light.

## The shell

No life data goes into the shell. On /life, the home draws its own left card and the shell's sidebar steps aside (`.frame:has([data-life-side])`). On the other tabs, the sidebar shows the head and nickname, read by `TabFrame` from the cached student.

At ≥1024 the sidebar's active tab is a filled pill, as in the mockup. The viewfinder corners are gone there; phones keep the ink pill.

## Screenshots

These come from the dev store (`USE_DEV_STORE=1 NEXT_PUBLIC_LIFE_MAIN=1`) with saves seeded directly, not from the playthrough script.

- **a:** brand-new 高二 9 月.
- **b:** 大二 19 歲 with 3 birthdays.
- **c:** stressed (cash 400, savings 300).
- **d:** adult, 22.

Each save is shot at 1440×900, 1280×800 and 1024×768. Phone shots at 390×844 are numbered top to bottom.

`scripts/life-playthrough.mjs` now waits for `/life?first=1` and picks the bar's action rather than the 下一章 kicker. It has not been run end to end since.
