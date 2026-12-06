# Master fix spec, Phase E: the 人生 home on a phone (report)

Branch `fix/phase-e`, stacked on `fix/phase-d` (PR #24). Written 2026-12-06.

## Read this first
1. **No migration, no save change.** Everything in this phase is in the home screen and the view the server builds for it (`lib/lifeGame/lifeView.ts`). `STATE_VERSION` stays 4.
2. **緊急預備金 now waits until the character moves out** (E2). An adult still living at home (`housing === "family"`) sees no panel. Before, every adult saw it. One thing does not line up yet: the 投資線 recap card 「緊急預備金存滿三個月了」 can still come up for an adult at home. The engine's investing unlock counts the fund wherever they live. Please say whether the panel should show for adults at home after all. It is one line in `lifeView.ts`.
3. **「五個能力 only after the first chapter is finished」 is read as the first finished part.** The header already counts parts as 章節 (1/25). If you meant a whole line, it is one condition in `LifeHome.tsx` (`showSkills`).
4. **One main button on a phone's first screen** meant moving the recap card (搞懂剛剛發生什麼) below the latest messages. On a desktop it is now its own row under the next step.
5. **A title that only repeated the button** (這個月開始 above a 這個月開始 button) is kept for screen readers only. A chapter keeps its title (the line's name).
6. The spec's heading names "one reward system", but no item under it says what to change. I changed nothing for it.

## What changed

### E1: the first screen on a phone
At 390×844, without scrolling, a phone now shows:
- the name, the school year or month, and the age;
- the room with the character;
- the step's one-line lead and the one main button;
- the latest one or two messages as compact cards (`PhoneNotice`): bills, part-time work, friends, 徽章.

The full-size handset is no longer on a phone; it stays on a desktop. The gate readout (連續, 章節, 淨資產) is off a phone too: the money section further down shows 淨資產.

| | Before | After |
|---|---|---|
| Main button, 390×844 | y 784–832, under the tab bar | y 473–521 |
| Main button, 320×700 | below the fold | y 473–521 |
| Room | y 308–648 | y 92–372 |

On a phone the order is: room, next step, latest messages, life strip, money, route, five skills. The header's two rows take their own places (`display: contents`). Nothing moved in the markup's reading order except the recap card.

### E2: panels appear when they first mean something
- **淨資產** with the 現金 / 存款 split: from month 0.
- **信用紀錄:** only once there is a card or a student loan.
- **緊急預備金:** only after moving out (see point 2).
- **五個能力:** only after the first finished part, and only the skills that have started. No 未起步 rows. The radar draws only with 3 or more started skills; with fewer, the list is enough.
- **章節路線:** the lines done and open, and the next locked one. The count (x / 12 條完成) shows only once one is done.
- **連續:** from 2 days in a row. On a phone it is a small line under the name.
- No zeros on a first visit: no 章節 0, no 連續 0, no 0 個月.

### E3: each thing said once
- The 下一站 block is gone from the header; the next step's section and its button say it.
- The kicker no longer repeats the month (the header has it).
- The tour now names only what is on screen, in a phone's order, one short line each. A panel that isn't there yet has no step. It also used to call the main button 藍色按鈕; the button is black, and it now says 這顆按鈕是下一步.
- The tour finds the visible copy of a target (`visibleTarget` in `LifeTour.tsx`), since the messages exist twice: the cards on a phone, the handset on a desktop.

### E4: accessibility and width
- **The radar** is `role="img"` with a description that names each skill and its parts, for example 「五個能力的雷達圖：賺 2/5 段、管 4/5 段…」. The list under it reads as text.
- **The route** list has a summary label: done, open and next.
- **At 320 px wide nothing scrolls sideways.** I checked all four states. The route still scrolls inside its own row, as before.

### E5: saving
When payday has a save:
1. The pay lands in 現金 first.
2. After 250 ms, the saved part slides to 存款: the bar's two pieces change width over 700 ms.
3. The character's speech bubble says 「存起來 NT$900，現金 → 存款」 for about 2.6 s. The bubble is `aria-live`, so a screen reader hears it.
4. The month's next card comes up after the move.

淨資產 does not change during the move. Measured in the browser (390×844, 先存三成):

| Time | 現金 | 存款 | 淨資產 |
|---|---|---|---|
| Before payday | 3,501 | 5,900 | 9,401 |
| Pay landed | 6,501 | 5,900 | 12,401 |
| Saved | 5,601 | 6,800 | 12,401 |

With reduced motion, the final figures show at once and the bubble still says it.

### E6: desktop
The same layout. The sign is now the station on the left and the gate on the right; the 下一站 column is gone. The same no-empty-panels rules apply, and the handset stays under the route beside the skills.

## Screenshots (`master-fix/phase-e/`)
The four seeded lives:

| State | Phone screen | Phone, whole page | Desktop |
|---|---|---|---|
| Month 0 (高二 10 月, 16) | `01-month0.jpg` | `01-month0-full.jpg` | `desktop-01-month0.jpg` |
| After the first part | `02-after-first-chapter.jpg` | `02-after-first-chapter-full.jpg` | `desktop-02-after-first-chapter.jpg` |
| Age 18 (大一) | `03-age18.jpg` | `03-age18-full.jpg` | `desktop-03-age18.jpg` |
| Adult (22) | `04-adult.jpg` | `04-adult-full.jpg` | `desktop-04-adult.jpg` |

Also:
- Saving: `05-save-moving.jpg` (mid-move) and `06-save-after.jpg`.
- Before the change, for comparison: `before-01-month0.jpg`, `before-04-adult.jpg`, `before-desktop-01-month0.jpg`, `before-desktop-04-adult.jpg`.

## Checks
- `tsc` and `eslint`: clean.
- `npm run check`: 373 / 373 tests pass, contrast 0 misses, design-static 0 problems.
- `check:names`: 0 hits.
- `npm run build`: passes.
- New tests: `tests/phaseE.test.ts` (6). It covers:
  - 緊急預備金 in the prologue, for an adult at home and for an adult who rents;
  - the panel rules;
  - the phone order;
  - the tour filter and length;
  - the text alternatives;
  - the saving's in-between view.

## A 5-minute phone test
1. Open 人生 on a phone. Without scrolling, you see the room, one black button and the newest message cards. Nothing scrolls sideways.
2. Tap 怎麼玩. The steps go in the order of the screen, and none points at something that isn't there.
3. Tap the main button on payday and choose 先存三成. The bubble says how much moved. Scroll to 淨資產: 現金 went down, 存款 went up, and the total is the pay.
4. On a new account: no 連續, no 章節 count, no 五個能力, no 緊急預備金, no 信用紀錄.
5. Finish one part: 五個能力 appears with only that skill.
6. Turn on VoiceOver. On the radar it reads each skill's parts; on the route it reads what is done, open and next.
