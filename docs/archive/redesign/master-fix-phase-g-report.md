# Master fix spec, Phase G: before any school (report)

Branch `fix/phase-g`, stacked on `fix/phase-f` (PR #26). Written 2026-12-06.

## Read this first
1. **The spec marks this phase "after the test, with my OK".** You asked for every phase, so it is built. Nothing in it changes anything for students until you do the rollout below by hand. The only things live on merge are:
   - 換一組代碼 (it answers 「現在還不能換代碼」 until step 1 is done);
   - the reveal page;
   - the lesson plans;
   - the export.
2. **Hashed codes need one new secret and a five-step rollout.** It has two migrations, 33 and 34. Do them in this order; each step is safe to stop after:

   | Step | What you do | What changes |
   |---|---|---|
   | 1 | Set `ACCESS_CODE_SECRET` in Vercel (Production and Preview), e.g. `openssl rand -hex 32`, and redeploy. **Never change it afterwards.** | New and changed codes get a hash, while migration 33 is missing they are stored plain as before. Google sign-ins get a signed cookie. Nobody is signed out. |
   | 2 | Apply `migration-33-access-code-hash.sql`. | The hash and `session_epoch` columns exist. Each student gets their hash the next time they sign in. 換一組代碼 works. |
   | 3 | Run `scripts/hash-access-codes.ts` (counts only), then again with `--apply`. Use the same secret, plus `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, in your shell (not `.env.local`). | Every remaining code gets its hash. It prints counts, never a code. |
   | 4 | Set `ACCESS_CODES_HASHED_ONLY=1` in Vercel and redeploy. | New codes are stored as a hash only, and plain codes are no longer read. |
   | 5 | Apply `migration-34-drop-plain-access-codes.sql`. | The plain codes are cleared. It refuses if any code still has no hash. |

   - **Going back.** Before step 5, `migration-33-…-down.sql` undoes everything. After step 5 the codes cannot be recovered from their hashes. 34's down file is a documented no-op, and 33's down file refuses while any student has only a hash, so nobody is locked out by accident.
   - **The privacy page.** I did not add "we keep only a hash of your code". It is not true until step 5. After step 5, a sentence like 「資料庫只存這組代碼經過加密運算後的結果」 can go in.
3. **Older Google cookies.** Before this phase, the `fs_uid` cookie (Google sign-in) was a bare student id, unsigned. Now it is signed. To sign nobody out, a bare id is still accepted until that student changes their code. After a code change it is refused. Refusing every unsigned cookie at once would sign every Google user out one time. That is a change for students, so it gets its own question: **do you want that?** It is one line in `lib/accessCodeHash.ts` (`uidCookieValid`).
4. **Lesson plans now put at most 30 minutes of units in a period, always with the full 10 minutes to close.** Before, it was up to 35 minutes with a 5-minute close.
   - 存錢線 (31 minutes) and 消費線 (32 minutes) go from 1 period to 2.
   - No unit in any course is longer than 30 minutes, so every period fits.
   - I read "fit 30 minutes of class time" as the units in one 45-minute period. If you meant a whole 30-minute lesson (warm-up and discussion included), say so: it is `UNIT_BUDGET` in `lib/lessonPlan.ts`.
5. **The before/after export is the one place a test score leaves the student.** It goes only to the owner of a 班級 組隊, under group nicknames.
   - It is said on the class join page, on the group page and in the privacy page.
   - Students who joined a class group before this release were not told. Groups went live yesterday, so there are few such students. If you want them excluded, the export can skip members who joined before the deploy date.
6. **G4 needed no new titles.** Every public page already had a Chinese title and description. I gave the two class-mode pages their own description and the lesson plans a fuller one, and added a test so a new page cannot ship without them. Google Search Console and `sitemap.xml` are yours, as the spec says.

## What changed

### G1: hashed access codes
- **Where it lives.** `lib/accessCodeHash.ts` holds HMAC-SHA256 of the code under `ACCESS_CODE_SECRET`. It is its own variable, not the Supabase key, because that key may be rotated, and a new key would match no stored code. Local dev and tests use a fixed local key. In production without the secret, hashing is off and everything works as before.
- **Look-up and storage.** `lib/db.ts`:
  - looks a code up by its hash first;
  - then by the plain code, until step 4;
  - fills in a missing hash the first time an older student signs in;
  - stores both forms for a new student until step 4, then the hash only.
- **The settings page no longer carries the code.** It used to put the code into the page for the 顯示 button. Now 「看我的代碼」 opens `/settings/code`. That page shows the code this device signed in with (the code cookie), and only when that code still belongs to the signed-in student. A device signed in with Google gets a note instead. The page is `noindex`.
- **Where the code is shown now:** at sign-up (with 存下我的學習卡), on `/settings/code`, and once right after 換一組代碼. The session answer never had it.

### G2: 換一組代碼
- **The control.** A row in 設定 asks first: 「舊代碼馬上不能用，其他手機和電腦都會登出。這台會留著，新的代碼只會出現一次。」. Then it shows the new code with 存下我的學習卡.
- **The route.** `POST /api/account/code` does the following:
  - needs a session and `{confirm:"change"}`;
  - allows 3 changes a day per student (`CODE_CHANGES_PER_STUDENT`);
  - is `no-store`;
  - answers 「現在還不能換代碼」 without the secret (step 1) or migration 33.
- **Every other session ends.** The student's `session_epoch` moves on by one:
  - a device signed in by the old code finds nobody;
  - a signed `fs_uid` from before the change is refused;
  - this device gets the new code cookie and, if it had one, a new `fs_uid`.
- **A Google-only student has no code,** so the row is not shown to them.
- **Checked in the browser:**
  - the second device on the old code went to /signup after the change;
  - the old code's sign-in answered 404 and the new one 200.

### G3: teacher basics
- **Lesson plans.**
  - Every plan has 單元和時間: each unit, its minutes and its period, including a unit the period tables leave out for a missing field.
  - Each period shows 「暖身 5 分鐘＋單元 21 分鐘＋討論 10 分鐘，共 36 分鐘」.
  - Units in a period never pass 30 minutes (point 4).
- **The export.** `下載前測和後測（CSV）` is on the group page, for the owner of a class group only. Everyone else gets 404 from `GET /api/groups/<id>/export`.
  - Columns: 暱稱, 課程, 前測, 後測, 進步（題）.
  - Scores are the same ones the course page compares: the latest of each on the current question bank, course context only. A 人生 chapter's three quick questions are left out.
  - It never contains a name, school, grade, id or code (tested).
  - A cell that looks like a spreadsheet formula is kept as text.
  - It opens in Excel as UTF-8 (BOM).
  - Sample: `master-fix/phase-g/08-export-sample.csv`.

### G4: titles and descriptions
I fetched every page in `sitemap.xml` plus the class pages. All had a Chinese `<title>` and description.

New:
- the class pages' own descriptions;
- 「報稅線的教案和學習單：約 50 分鐘…」 on each plan;
- the test in `tests/phaseG.test.ts`.

## Migrations, in order
1. `supabase/migration-33-access-code-hash.sql` (down: `migration-33-access-code-hash-down.sql`). Rollout step 2.
2. `supabase/migration-34-drop-plain-access-codes.sql` (down: `migration-34-drop-plain-access-codes-down.sql`, a no-op). Rollout step 5. Not reversible.

Both pass `supabase/test/run-redesign-migrations.sh`:
- 33 runs in the usual cycle (up, behaviour, down, up and down twice).
- 34 has its own section at the end, since it clears data. The section checks four things:
  - it refuses while a code has no hash;
  - it clears every plain code once all are hashed;
  - a second run is harmless;
  - 33's down file then refuses.

## Screenshots (`master-fix/phase-g/`)
- `01-settings.jpg`: 設定 with 看我的代碼 and 換一組代碼.
- `02-reveal-page.jpg`: /settings/code, the code shown.
- `03-change-ask.jpg`: the question before changing.
- `04-change-done.jpg`: the new code, once.
- `05-plan-cunqian-full.jpg`: 存錢線's plan: 單元和時間, two periods with their totals.
- `06-member-class-group.jpg`, `09-member-sees-notice.jpg`: a class group as a member, with the notice about the export.
- `07-owner-export-button.jpg`: the owner's download.
- `08-export-sample.csv`: what it downloads (throwaway dev-store accounts).
- Desktop (1440×900): `desktop-01-settings.jpg`, `desktop-02-reveal-page.jpg`, `desktop-05-plan-cunqian.jpg`, `desktop-07-owner-export.jpg`.

The codes in the shots are throwaway dev-store accounts.

## Checks
- `tsc` and `eslint`: clean.
- `npm run check`: 387 / 387 tests pass.
- `check:names`: 0 hits.
- `npm run build`: passes.
- Migration harness: ALL PASS.
- New tests:
  - `tests/phaseG.test.ts` (8): the hash, the signed cookie, the wiring, the pages, the migrations and script, the plans, the export, titles.
  - A dev-store flow (`tests/support/phaseGFlow.ts`) covering:
    - hashed sign-in and the lazy backfill;
    - a code change ending the old code and old cookies;
    - hashed-only mode;
    - the export as owner, member and friend group.
- Updated: `tests/teachers.test.ts` and `tests/e2e/teachers-e.mjs` for the 30-minute budget.

## A 5-minute phone test
1. 設定: tap 看我的代碼, then 顯示. It is your code. Back in 設定, the code is nowhere on the page.
2. Sign in with the same code on a second phone. On the first, tap 換一組代碼, then 換新代碼. Write down the new code.
3. On the second phone, reload: it is signed out, and the old code no longer works. The new one does.
4. Open /teachers/cunqian: 單元和時間 lists three units, and there are two periods, each with 共 … 分鐘.
5. As a teacher account, open a 班級 組隊 with two students who did a 前測 and 後測. Tap 下載前測和後測（CSV）. The file has nicknames and scores only. As a student, the same group shows the notice and no button.
