# Master fix spec, Phase F: words, safety, signup card (report)

Branch `fix/phase-f`, stacked on `fix/phase-e` (PR #25). Written 2026-12-06.

## Read this first
1. **Migration 32 (`group_reports`) is new. Apply it by hand after 31.** It is additive, with RLS on and no policies. The down file is `migration-32-group-reports-down.sql`. It passes `supabase/test/run-redesign-migrations.sh`: up, behaviour, down, then up and down twice.

   Until it is applied, the server answers 「檢舉這個組隊」 with 「現在沒辦法檢舉。可以先離開這個組隊，再告訴老師。」 and nothing else breaks.
2. **D17 (the 學習卡 picture) was already built in Phase B** (`components/LearnCard.tsx`, on the sign-up code screen). It matches F2: drawn in the browser, never uploaded, no QR, and a fixed file name rather than the code. This phase adds a test for it and changes one line of its wording (below).
3. **I changed more words than the spec's three.** The header, the footer and four pages linked to the student's home with 我的學習 / 回到我的學習. With 人生 on, home is /life, so those links now say 我的人生 / 回到我的人生. Every word follows the 人生 flag: with `NEXT_PUBLIC_LIFE_MAIN=0` the course site keeps all its old words.
4. **Nobody reads the reports yet.** They are kept in `group_reports` with the reported name. There is no admin page. To look at them, use the Supabase table editor (service role): `select * from group_reports order by created_at desc`.
5. The spec says to stop after Phase F. You asked for every phase, so G and H follow on their own branches.

## What changed

### F1: 人生 words at sign-up and in the account
The words sit in one place (`lib/signupWords.ts`, plus `MY_HOME` in `lib/flags.ts`), so the page, the form and the saved card agree.

| Where | Before | With 人生 on |
|---|---|---|
| `/signup` tab title | 建立學習卡 | 存下你的人生 |
| `/signup` headline | 拿一張學習卡。 | 存下你的人生。 |
| Sign-up form button | 建立並開始上課 | 建立帳號，繼續過 |
| Code screen button | 開始上課 | 回到我的人生 |
| 學習卡 picture, small line | 換手機或電腦時，用這組代碼接著上課。不要給別人看。 | 換手機或電腦時，用這組代碼接著過你的人生。不要給別人看。 |
| Site header button (signed in) | 我的學習 | 我的人生 |
| Site footer link (signed in) | 我的學習 | 我的人生 |
| 錯題夾 (empty), its button | 回到我的學習 | 回到我的人生 |
| 工具箱, its button | 回到我的學習 | 回到我的人生 |
| Completion page, second button | 回到我的學習 | 回到我的人生 |
| End of a simulation, the ride home | 回到我的學習。 | 回到我的人生。 |

Unchanged on purpose:
- 「存下我的學習卡」, the spec's own words for D17.
- The form heading 「你的學習卡」.
- The landing's 「建立我的學習卡」 fare gate, which is the landing page, not sign-up.

### F2 (D17): the 學習卡 picture
Right after the code is shown, 「存下我的學習卡」 draws a 1080×680 card on a canvas: the metro stripe, 錢途 Finline 學習卡, the nickname, the code and the line above.
- **On a phone** it opens the share sheet, where 儲存影像 puts it in the photos.
- **Elsewhere** it downloads `finline-學習卡.png`.
- Nothing is sent to the server. A test checks there is no `fetch`, no beacon, no QR library, and no code in the file name.

### F3: group names
- **Class groups take presets only.** The form shows the four presets as choices with no text box, and the server refuses anything else with 「班級組隊從這幾個名字裡選一個。」 (`groupNameFor` in `lib/groups/rules.ts`).
- **Friend groups keep the text box** and its filter (links, @handles, runs of 4+ digits, crude words).
- **「檢舉這個組隊」** is on `/groups/<id>`, for a member of a friend group who is not the owner. It asks first: 「這個組隊的名字不恰當嗎？」 / 「檢舉之後，這個名字在你這裡會藏起來，檢舉會被記下來。開組隊的人不會知道是誰檢舉的。」 Then:
  - for the reporter, the name becomes 已檢舉的組隊 on the group page, in their list and on the join page;
  - one row is kept in `group_reports`: the group, the reporter and the name as it was. A second report changes nothing.
  - the owner and the other members see exactly what they saw before. Nothing they get back mentions a report (tested: the owner's view is identical before and after);
  - the server reads `group_reports` only for the reporter's own rows.
- **A class group has no report button.** Its name is a preset, so the server refuses a report there.
- **The privacy page says so:** a report keeps which group, its name at the time and when; the owner never sees who reported.
- **Who sees a group's name:** its members and the join page, as before. The weekly card renderer (`lib/groups/card.ts`) is not served anywhere yet.

## Migrations, in order
1. `supabase/migration-32-group-reports.sql` (down: `migration-32-group-reports-down.sql`). Needs 31.

## Screenshots (`master-fix/phase-f/`)
- `01-signup.jpg`: the sign-up page with the new headline.
- `02-signup-code-card.jpg`: the code, 存下我的學習卡 and 回到我的人生. The code shown is a throwaway dev-store account.
- `03-create-class-presets.jpg`: 班級 picked, presets only.
- `04-member-before-report.jpg`: a member of a friend group, before reporting.
- `05-report-ask.jpg`: the question before reporting.
- `06-member-after-report.jpg`: the same member after: 已檢舉的組隊.
- `07-owner-after-report.jpg`: the owner after: the name and nothing about a report.
- Desktop (1440×900): `desktop-01-signup.jpg`, `desktop-06-member-after-report.jpg`.

## Checks
- `tsc` and `eslint`: clean.
- `npm run check`: 379 / 379 tests pass.
- `check:names`: 0 hits.
- `npm run build`: passes.
- New tests:
  - `tests/phaseF.test.ts` (6): the words, home links, the card, presets, migration 32, and a dev-store flow (`tests/support/phaseFFlow.ts`) with two accounts, a report and the owner's unchanged view;
  - migration 32's checks in `run-redesign-migrations.sh`.

## A 5-minute phone test
1. Sign out and open /signup. It reads 存下你的人生。. Make an account with a nickname. The code screen has 存下我的學習卡: tap it and save the picture to the photos, then 回到我的人生.
2. In 組隊, tap 班級: there is no text box, only the four names. Tap 朋友 and type a name.
3. On a second phone, join that group with its 組隊碼. At the bottom, tap 檢舉這個組隊, then 檢舉. The title becomes 已檢舉的組隊, and the 組隊 list says so too.
4. On the first phone (the owner), reload the group. The name is unchanged and there is no report button or notice.
