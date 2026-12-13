# 人生 build, Phase 0 report (2026-12-03)

Branch `life/phase-0`, from `origin/main` at `c799d18`.

## What I built

- `docs/plan-life.md`: branches, the engine and what changes, the chapter map
  for all 12 lines, three licensed character kits with phone-size
  screenshots, data and migrations, what could break, and 12 decisions.
- `docs/plan-life/art/`: 9 screenshots at 390×844 and 360×740.
- No app code, no migrations, no flag yet (`NEXT_PUBLIC_LIFE_MAIN` arrives in
  Phase 1 with the first code behind it).

## Migrations to run

None in this phase. Phase 3 brings migration 28 (`context` on `task_results`,
`simulation_runs`, `line_tests`), described in the plan, §5.

## Skipped, or not sure

- **Full-body kit screenshots.** The Open Peeps and Humaaans source files are
  behind a Gumroad download with an email form. I didn't download them (needs
  your OK). The grids are DiceBear's half-body renders of the same parts.
- **The Dec 1 plan doc and the pilot kit** are not in the repo or any branch.
  I haven't read them.
- **Notionists' license** is confirmed only by DiceBear. The artist's page
  didn't load.
- **Humaaans' license**: the site says CC0, one secondary site says CC BY 4.0.
  Confirm from the file inside the download.
- **Payroll and credit-card figures** for part-timers, students and 18-year-olds
  are listed for verification in the plan, §5, but not verified yet.

## Test on a phone in 5 minutes

Nothing to tap yet. Open `docs/plan-life.md` on GitHub from the PR on a phone:
the screenshots render inline at the size a student would see them.

## Checks

- `npm run check`: 229 tests pass, 0 fail; contract, content (0 errors, 94
  existing warnings), contrast and design checks pass.
- `npm run build`: passes.
- `npm run check:names`: 0 hits.
