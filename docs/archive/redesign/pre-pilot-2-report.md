# Pre-pilot Phase 2: one correct pay slip calculation

Branch `fix/pre-pilot-2`, stacked on `fix/pre-pilot` (Phase 1). Date 2026-12-05.

## What changed

- **`lib/payroll/brackets.ts`** (new) holds the four official 2026 tables as data, read from the official files (勞保局 odt/ods, 健保署 pages) on 2026-12-05. `docs/sources.md` items 29 to 32 give each URL and the checked-on date.
  - 勞保 投保薪資分級表, including the part-time and below-minimum brackets.
  - 勞保 + 就保 保險費分擔金額表: the employee's 30-day amounts.
  - 健保 投保金額分級表 with the 本人 premium per level.
  - 勞退 月提繳分級表, 62 levels.
- **`lib/payroll/payslip.ts`** (new) has one `payslipFor(gross, { pensionRate, partTime, healthWithParents })`.
  - It returns 勞保自付, 健保自付 (the employee alone), 勞退自提, 雇主提繳 and 實發.
  - It also has `netPay`, `laborInsuredSalary`, `healthInsuredAmount` and `pensionWage`.
- **Everything now uses it:**
  - The life game. `lib/lifeGame/payroll.ts` re-exports it and keeps 失業給付. The part-time slip `partTimeSlip` uses `{ partTime, healthWithParents }`.
  - `lib/tasks/compute.ts` (`netPay`, `netPayMinus`).
  - The 薪資單 document.
  - `lib/onboarding.ts`, through `netPay`.
  - `lib/sims/taxFiling.ts`: its own rates (`LABOR_INSURANCE_RATE`, `HEALTH_INSURANCE_RATE`, `INSURANCE_RATES_SIMPLIFIED`, `TAX_YEAR.payroll`) are deleted. 小明 (under the minimum wage) goes on the part-time brackets.
  - `lib/simulation.ts`: `LABOR_INSURANCE`, `NHI_PREMIUM`, `NET_SALARY` and `EMPLOYER_PENSION` are now read from it, and `lib/coach.ts` gets them through these.
  - `lib/lifeGame/constants.ts`: `PAYROLL` is deleted; `MIN_MONTHLY_WAGE_2026` reads the table's minimum.
  - Two old lesson pages had typed numbers and now compute them: `components/lessons/Module3.tsx` (雇主提繳) and `Module19.tsx` (實領 on 30,000).
- **Two kinds of rounding error the old code had:**
  - It used the actual salary instead of the bracket.
  - It rounded 勞保 as one 12.5% rate. 勞保局 rounds 普通事故 (11.5%) and 就業保險 (1%) separately, so 11,100 is 277, not 278.
  - The new test re-derives every official amount from its rate, so a mistyped table cell fails the test.
- **TaxSim's on-screen notes** no longer say 「簡化估算」. They now say the figures come from 勞保局's and 健保署's 2026 tables.

## Every number that changed on the site (old → new)

| Where | Figure | Old | New |
|---|---|---|---|
| 職涯線 雲朵行銷公司 slip, landing 先做一題看看 (gross 34,000) | 勞保自付 | 850 | 870 |
| | 健保自付 | 527 | 540 |
| | 實發 (s1 answer) | 32,623 | 32,590 |
| 職涯線 工作 A 剩多少 (s2 answer, 34,000 − 21,099) | | 11,524 | 11,491 |
| 職涯線 工作 B 剩多少 (s3 answer, 30,000 − 13,699) | | 15,086 | 15,073 |
| 職涯線 s4 (which job leaves more) | | B | B (unchanged) |
| 起薪線 qixin s1 實發 (32,000) | | 30,704 | 30,651 |
| 起薪線 qixin s2 剩多少 (32,000 − 15,199) | | 15,505 | 15,452 |
| Goal step budget (onboarding, 32,000 stand-in) | 每月剩 | 15,505 | 15,452 |
| Any slip at 30,000 | 勞保 / 健保 / 實發 | 750 / 465 / 28,785 | 758 / 470 / 28,772 |
| Any slip at 32,000 (life game first job, documents preview) | 勞保 / 健保 / 實發 | 800 / 496 / 30,704 | 833 / 516 / 30,651 |
| Any slip at 40,000 | 勞保 / 健保 / 實發 | 1,000 / 620 / 38,380 | 1,002 / 622 / 38,376 |
| 29,500 and 45,800 | | | unchanged (738 / 458; 1,145 / 710) |
| 人生 weekend job, 40 h (7,840), and the landing hero | 勞保 | 278 | 277 |
| | 實領 | 7,562 | 7,563 |
| | 自提 6% | 470 | 522 (6% of the 8,700 bracket) |
| 人生 summer job, 80 h (15,680) | 勞保 | 738 | 396 (bracket 15,840) |
| | 實領 | 14,942 | 15,284 |
| First-salary simulation and coach (36,000) | 勞保 / 健保 | 864 / 558 | 908 / 563 |
| | 實發 | 34,578 | 34,529 |
| | 雇主提繳 | 2,160 | 2,178 |
| Old lesson Module 3 (雇主提繳 on 36,000) | | 2,160 | 2,178, and the bracket NT$36,300 is named |
| Old lesson Module 19 (實領 on 30,000) | | 28,600 (typed) | 28,772 |
| 報稅 sim 小明 (15,000/month, part-time) | 勞保 | 375 | 396 |
| | 健保 | 233 | 458 (see doubt 1) |
| 報稅 sim 阿美 (45,833) | 健保 | 711 | 748 |
| 報稅 sim 阿豪 (100,000) | 健保 | 1,551 | 1,568 |

Every answer above is computed (`ComputeRef` or the shared function), so the stored content didn't change and a student's correct answer is the new number. No pre/post test question depends on these figures (`lib/prePostQuestions.ts` asks about 自提's 6% cap and what the insurances are), so **`bank_version` is not bumped**.

## Old saves

- The game never stores past pay slips. It stores the current prologue month's slip (`story.prologue.slip`) and books each month's income into the ledger and history. Adult months recompute the slip from `job.grossMonthly` each payday.
- An old save therefore keeps the slip it has until its next payday, and its past months stay as they were.
- `tests/lifeStory.test.ts` has a new test that proves this. It takes a save holding the old 278 slip, loads it through `StorySchema`, checks it still shows 278, plays to the next payday, and checks that slip is 277.

## Not sure about (your call)

1. **健保 for a part-timer who isn't a dependant.** The 報稅 sim's 小明 (15,000 a month) now pays 健保 on level 1 (29,500), i.e. 458, because 健保署's table starts at 29,500.
   - I believe part-time employees insured through an employer can't go below level 1, but I didn't find 健保署's own page saying so in this phase.
   - If that's wrong, 小明's 健保 should be lower. The 人生 high-schooler isn't affected: they stay with their parents (item 27).
2. **The 2027 tables are out.** 勞動部 published the 116年 (2027-01-01) tables, with a minimum wage of 30,900. Everything here is 2026, as the spec asked. The game's calendar runs past 2026, but adding a second year is a separate change.
3. **A typo in the official 勞保 file.** Level 2 is printed 「28,801元至30,300元」. I read it as 29,501 to 30,300, which matches 健保署's and the 勞退 table.
4. **No income tax is withheld on any slip** (same as before). At these salaries the monthly withholding is 0 or close to it, and the yearly tax notice covers tax.

## Checks

- `npm run check`: 264 pass, 0 fail, including `tests/payroll.test.ts` (13 tests) and the old-save test.
- `npx tsc --noEmit`: clean.
- `npx eslint .`: the same 5 errors and 10 warnings as before.
- `npm run build`: passes.

## Test in 5 minutes

1. `/line/zhiya`, first unit: the 雲朵行銷公司 slip reads 勞保 870, 健保 540, 實發 32,590. Typing 32590 for 「工作 A 實發多少」 is marked right.
2. Landing, logged out: the hero's pay slip shows 勞保 −277 and 實領 NT$7,563. 先做一題看看 shows the same 34,000 slip as step 1.
3. `npx tsx --test tests/payroll.test.ts`: 13 pass.
4. 人生 as a guest: take the weekend job. The slip at the next payday shows 勞保 277.
