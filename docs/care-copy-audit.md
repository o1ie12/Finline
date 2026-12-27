# Care copy audit (care pilot Phase 1, step 2)

Branch `care/copy` off `main` at `fef8543`, 27 December 2026. Spec: `docs/care-pilot.md` section 3.

**Status: built, waiting for the read-aloud.** Oliver asked on 27 December to build without waiting, so every care line below is in the code as `careLine(default, care)` where the default line is written (`lib/audience.ts`). Nothing shows them outside a care session, and care sessions are off until `NEXT_PUBLIC_CARE_PILOT=1`. Ryan still reads every care line out loud before that flag goes on in production; a changed line is a one-string edit next to its default.

Class (c) lines are registered with `null` (left out in care). Rows 19, 20, 30, 31, 37, 40, 47, 49, 50, 65 and 70 are class (a) and have no care version. Row 66 (`family_help`) is not built: leaving an event out needs a change to the life engine's event draw, and a care session never reaches age 22.

## How the search was done

- Parent words: `爸媽|媽媽|爸爸|父母|家人` in `lib`, `content`, `components`, `app` (`.ts`, `.tsx`): **67 hits in 26 files** (the spec expected about 70).
- Home and allowance words: `零用錢|回家|家裡|跟家人一起保|告訴家人|家長|法定代理人`: 55 more lines. The ones that assume a family are in the tables; the rest are listed at the end as kept.
- Classes: **(a)** keep, it is a fact or does not assume this player has family; **(b)** care version; **(c)** left out in care (`care: null`).
- Stand-ins used for the adult in a scene: 生輔老師 when someone speaks to the player (the spec's own example), 信任的大人 in answer choices about checking with someone, 朋友 or 室友 for everyday people, nobody when the player decides alone.
- None of the care lines uses 安置, 孤兒, 弱勢, 院童 or 機構, and none mentions why the player lives where they live.

## A. Lines the session shows (read these first)

The session plays the scam game, the pay slip, the lease, the first months of 人生 and the before/after questions (spec 4.3 and 4.4). The lease game and `components/documents/Payslip.tsx` have no hits.

### A1. Scam game (`lib/sims/fraud.ts`)

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 1 | `lib/sims/fraud.ts:57` (c21) | 你的帳戶涉及洗錢案，這是你的拘票。偵查不公開，不能告訴家人，請把存款轉到法院的監管帳戶，查清楚就退還 | b | 你的帳戶涉及洗錢案，這是你的拘票。偵查不公開，不能告訴任何人，請把存款轉到法院的監管帳戶，查清楚就退還 | The spec's example; the trick works the same. |
| 2 | `lib/sims/fraud.ts:59` (c21 explain) | …「不能告訴家人」是為了讓你沒機會求證。 | b | …「不能告訴任何人」是為了讓你沒機會求證。 | Matches row 1. |
| 3 | `lib/sims/fraud.ts:80` (c7 sender) | 家人 | b | 室友 | A normal message from someone the player lives with. |
| 4 | `lib/sims/fraud.ts:80` (c7 text, line 81) | 晚餐想吃什麼，我下班順路買 | b | 晚餐想吃什麼，我回來順路買 | 室友 may not have a job; same everyday tone. |
| 5 | `lib/sims/fraud.ts:83` (c7 explain) | 日常家人對話，沒有任何可疑之處。 | b | 日常室友對話，沒有任何可疑之處。 | Matches row 3. |

### A2. First months of 人生 (prologue)

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 6 | `lib/lifeGame/prologueCards.ts:88` (month 0, phone plan) | 爸媽說：月租從這個月起你自己付。399 的夠用，599 的流量多一倍。 | b | 生輔老師說：手機月租從這個月起你自己付。399 的夠用，599 的流量多一倍。 | The spec's example. |
| 7 | `lib/lifeGame/prologueCards.ts:101` (month 1, job offer) | 時薪{時薪}，一週大概 10 小時，要你爸媽簽同意書。要不要來？ | b | 時薪{時薪}，一週大概 10 小時，要法定代理人簽同意書。要不要來？ | Under 18 the employer needs the 法定代理人's consent (勞基法 §46), a fact for everyone. Needs a `content/sources.ts` entry before it ships. |
| 8 | `lib/lifeGame/lifeView.ts:221` (where you are, prologue) | 家裡，你的房間 | b | 你的房間 | The room stays; "home" goes. |
| 9 | `lib/lifeGame/lifeView.ts:410` (phone notice, payday) | 週末飲料店的薪水和家裡給的零用錢。 / 家裡給的零用錢。 | b | 週末飲料店的薪水和這個月的零用錢。 / 這個月的零用錢。 | 零用錢 stays; who gives it is not said. |
| 10 | `components/life/LifeHome.tsx:729` (payday lead) | 家裡給的零用錢 {金額}（示意）。 | b | 這個月的零用錢 {金額}（示意）。 | Same as row 9. |
| 11 | `components/life/Payslip.tsx:35` (health note on the slip) | 依附家長投保 | b | 這份工作不另外扣健保 | Explains the 0 without saying whose 健保 covers the player. **Ask the 社工 how their kids are insured** before this ships. |
| 12 | `lib/lifeGame/prologueCards.ts:193` (month 8, class trip) | 六月底前要交。家裡出一半，另一半自己出。 | b | 六月底前要交，你自己要出 1,500。 | Same amount; does not promise who pays the rest. |
| 13 | `lib/lifeGame/prologueCards.ts:210` (month 10, daily-pay scam, option) | 問家人 / 家人說正常的工作不會要你先付錢。你沒有繳。 | b | 問生輔老師 / 生輔老師說正常的工作不會要你先付錢。你沒有繳。 | Same lesson, someone they actually have. |
| 14 | `lib/groups/badgeMoment.ts:26` (refusal labels) | 問家人 | b | 問生輔老師 | Code, not copy: the badge check must also accept the care label from row 13. |

Months 8 and 10 are past the session's two months; they are here because a player who keeps going would see them.

### A3. Before/after questions (`lib/prePostQuestions.ts`)

Phase 2 picks 5 of these. Rows 15 to 18 are wrong answer choices; rows 19 and 20 are a tax fact.

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 15 | `lib/prePostQuestions.ts:142` (pp-qixin-v2-3, option) | 全部存起來一毛都不花，想買東西時再跟家人另外拿 | b | 全部存起來一毛都不花，想買東西時再另外想辦法 | Still the wrong choice for the same reason. |
| 16 | `lib/prePostQuestions.ts:273` (pp-cunqian-7, option) | 讓爸媽或朋友看到自己有在管錢 | b | 讓老師或朋友看到自己有在管錢 | Same distractor. |
| 17 | `lib/prePostQuestions.ts:469` (pp-zhapian-4, option) | 先打電話跟家人確認 | b | 先打電話跟信任的大人確認 | Same distractor. |
| 18 | `lib/prePostQuestions.ts:504` (option) | 多半是家人或朋友不小心說出去的 | b | 多半是朋友或認識的人不小心說出去的 | Same distractor. |
| 19 | `lib/prePostQuestions.ts:641` (pp-baoshui-8, option) | 父母的報稅戶籍下一起申報 | a | (no change) | The tax rule itself. **Do not pick pp-baoshui-8 for the session**: its right answer is "under your parents". |
| 20 | `lib/prePostQuestions.ts:643` (pp-baoshui-8, explain) | 未滿一定年齡或仍在就學的子女，通常列在父母的報稅戶籍下一起申報。 | a | (no change) | Same as row 19. |

The 零用錢 lines in this file (160, 171, 195) are class (a): the word does not say who gives it.

## B. Lines outside the session

These screens do not run in a care session in Phase 2. The spec's scope rule says to build only what the session needs, so **my recommendation is to build section A only now**, and keep section B as the list for the day a care audience reaches courses or the later life stages. Care texts are proposed anyway so the review happens once.

### B1. Scams (courses and lessons)

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 21 | `content/lines/zhapian.ts:39` and `:322` (hook option) | 先問家人 | b | 先問信任的大人 | Same idea: check with someone. |
| 22 | `content/hookReveals.ts:86` | 先問家人能讓自己冷靜，再打 165 或官方電話確認更好。 | b | 先問信任的大人能讓自己冷靜，再打 165 或官方電話確認更好。 | Matches row 21. |
| 23 | `content/lines/zhapian.ts:236` (scammer's line) | 我們知道你可能是被利用。這是偵查不公開，你不能告訴任何人，家人也不行。 | b | 我們知道你可能是被利用。這是偵查不公開，你不能告訴任何人，老師也不行。 | The 我們 is the scammer speaking, as today. |
| 24 | `content/lines/zhapian.ts:249` | 要你保密，連家人都不能說。不讓你問別人，就是怕你發現。 | b | 要你保密，連身邊的人都不能說。不讓你問別人，就是怕你發現。 | Same point. |
| 25 | `components/documents/DocumentsPreview.tsx:123` | 這是偵查不公開，不能告訴家人。 | b | 這是偵查不公開，不能告訴任何人。 | Matches row 1. |
| 26 | `components/lessons/Module11.tsx:52` | …要你「配合調查」、不准告訴家人… | b | …要你「配合調查」、不准告訴任何人… | Matches row 1. |
| 27 | `lib/modules.ts:521` (option) | 先打電話給家人，請家人代為確認訂單內容 | b | 先打電話給信任的大人，請對方幫忙確認訂單內容 | Same distractor. |
| 28 | `lib/modules.ts:568` (option) | 直接封鎖對方就好，不需要告訴家人或任何人 | b | 直接封鎖對方就好，不需要告訴任何人 | Same distractor. |
| 29 | `lib/modules.ts:594` (option) | 一定是家人或朋友不小心洩漏給對方的 | b | 一定是朋友或認識的人不小心洩漏給對方的 | Same distractor. |

### B2. Taxes (報稅)

The rule that a student is usually listed under a parent's return is a fact (class a), but most questions around it ask the player about *their* parents.

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 30 | `lib/modules.ts:916` (option) | 父母的報稅戶籍下一起申報 | a | (no change) | The rule. |
| 31 | `lib/modules.ts:918` (explain) | 未滿一定年齡或仍在就學的子女，通常會列為父母的受扶養親屬… | a | (no change) | The rule. |
| 32 | `lib/modules.ts:935` (question) | 你還在念書，列在爸媽的申報裡。每年報稅前，家裡最好先做什麼？ | c | (left out) | Only works with parents. |
| 33 | `content/stations.ts:287` (hook) | 你覺得報稅只是爸媽的事，還是也跟你有關？ | b | 你覺得報稅只是大人的事，還是也跟你有關？ | Same question. |
| 34 | `content/stations.ts:289` (option) | 爸媽的事 | b | 大人的事 | Matches row 33. |
| 35 | `content/hookReveals.ts:144` | 很多學生跟爸媽一起報稅，但打工的收入也跟你有關。 | b | 很多學生還不用自己報稅，但打工的收入也跟你有關。 | Same point, no parents. |
| 36 | `content/stations.ts:297` (card title) | 還在念書，通常列在爸媽那裡 | b | 還在念書，通常列在扶養你的人那裡 | Fact kept, no assumption about who. |
| 37 | `content/stations.ts:298` (card body) | 未滿一定年齡或還在就學的子女，通常會列為父母的受扶養親屬… | a | (no change) | The rule. |
| 38 | `content/stations.ts:302`, `:303` (card) | 家人先講好，誰報哪些 / 各自申報又沒溝通… | c | (left out) | About a family filing together. |
| 39 | `content/stations.ts:306` (doLine) | 搞懂家裡怎麼報稅，答三題 | b | 搞懂報稅怎麼報，答三題 | Same task. |
| 40 | `components/lessons/Module22.tsx:16`, `:18` | 子女通常列在父母的申報戶下 / … | a | (no change) | The rule. |
| 41 | `components/lessons/Module22.tsx:32`, `:35` | 家庭成員各自申報… / 家人各自報稅、互不知情… | c | (left out) | Same as row 38. |
| 42 | `components/lessons/Module22.tsx:41` (exercise) | 你家有兩個念大學的小孩，爸媽的所得級距不同… | c | (left out) | Only works with parents. |

### B3. Insurance (保險)

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 43 | `content/lines/baoxian.ts:172` (hook option) | 爸媽有幫我買，但不清楚 | b | 有人幫我買，但不清楚 | Same answer. |
| 44 | `content/hookReveals.ts:185` | 很多人的保險是爸媽幫忙買的，找時間一起看看保了什麼。 | b | 很多人的保險是別人幫忙買的，找時間問問保了什麼。 | Matches row 43. |
| 45 | `content/lines/baoxian.ts:285` (task) | 媽媽幫你買了一張保單，保費由媽媽繳，保障的是你。你是這張保單的？ | b | 有人幫你買了一張保單，保費由他繳，保障的是你。你是這張保單的？ | The 要保人/被保險人 lesson needs a payer, not a parent. |
| 46 | `content/lines/baoxian.ts:292` (explanation) | …簽約、繳保費的媽媽是要保人… | b | …簽約、繳保費的那個人是要保人… | Matches row 45. |
| 47 | `content/lines/baoxian.ts:235` | 走得太早，家人少了收入。壽險留一筆錢給家人生活。 | a | (no change) | What life insurance is for, in any household. |
| 48 | `content/lines/baoxian.ts:105` | 家裡失火 | b | 住的地方失火 | Same risk. |
| 49 | `content/lines/baoxian.ts:233` | 家裡主要賺錢的人突然過世 | a | (no change) | A household risk in general, including the one they may have later. |
| 50 | `components/lessons/Module31.tsx:22` | 壽險：保障身故後家人的經濟保障。 | a | (no change) | Definition. |
| 51 | `components/lessons/Module4.tsx:179` | 另外，回家可以問問家人：我們家有沒有保險？是純保障型、還是儲蓄型？ | b | 另外，可以找時間問問：自己有沒有保險？是純保障型、還是儲蓄型？ | Also drops a 我們. |
| 52 | `components/lessons/Module29.tsx:36` | 如果家人住院需要用到健保不給付的自費藥物或病房… | b | 如果你住院需要用到健保不給付的自費藥物或病房… | Same question about the player. |
| 53 | `lib/modules.ts:216` (question) | 家裡長輩說買了一張「會還本、有滿期金」的保單… | b | 有人說他買了一張「會還本、有滿期金」的保單… | Same quiz. |

### B4. Money for school, borrowing, investing

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 54 | `content/stations.ts:110` (hook option) | 爸媽會處理 | c | (left out) | The other two options still work. |
| 55 | `content/hookReveals.ts:111` | 爸媽會處理也好，但知道學費多少，對自己的選擇有幫助。 | c | (left out) | Matches row 54. |
| 56 | `content/lines/qixin.ts:254` (option) | 跟家人借 | b | 跟朋友借 | Still the wrong choice. |
| 57 | `content/lines/qixin.ts:260` (reason) | 先跟家人借，他們應該會幫忙，之後再慢慢還。 | b | 先跟朋友借，他們應該會幫忙，之後再慢慢還。 | Matches row 56. |
| 58 | `components/lessons/Module3.tsx:33` | …只能刷卡或跟家人借… | b | …只能刷卡或跟人借… | Same point. |
| 59 | `content/lines/xinyong.ts:359` (explain) | 申請人自己沒有收入，還款來源不明。後來：改由有收入的家人申請。 | b | 申請人自己沒有收入，還款來源不明。後來：等自己有穩定收入再申請。 | Same lesson, no family to fall back on. |
| 60 | `lib/modules.ts:242` (option) | …不需要父母 | b | …不需要法定代理人 | Wrong choice either way; the legal term is the fact. |
| 61 | `lib/modules.ts:243` (option) | 由父母/法定代理人陪同、本人臨櫃辦理… | b | 由法定代理人陪同、本人臨櫃辦理… | The rule names the 法定代理人. |
| 62 | `components/lessons/Module5.tsx:103` | 要由父母或法定代理人陪同。 | b | 要由法定代理人陪同。 | Same as row 61. |
| 63 | `components/lessons/Module5.tsx:113` (callout) | 父母每年有一筆 NT$2,440,000 的贈與稅免稅額… | c | (left out) | A fact, but it is about parents' money. |

### B5. Later life (age 22 on) and other screens

| # | File:line | Default | Class | Care | Why |
| --- | --- | --- | --- | --- | --- |
| 64 | `components/play/PaydayStep.tsx:100`, `components/play/SaveFirstStep.tsx:73` | 錢包裡已經有 {金額}：爸媽給你的第一筆生活費（示意）。 | b | 錢包裡已經有 {金額}：你畢業時手上的生活費（示意）。 | Same amount, no giver. |
| 65 | `lib/lifeGame/constants.ts:23` | (code comment) 爸媽給你的第一筆生活費 | a | (no change) | A comment, never shown. |
| 66 | `lib/lifeGame/eventText.ts:137` to `:144` (event `family_help`) | 家人需要幫忙 / 家裡這個月比較緊，媽媽問你能不能幫忙。 / 幫助家人也是錢的用途，量力而為。 | c | (event left out in care) | A friend version would repeat the friend-loan event. |
| 67 | `lib/lifeGame/chapters.ts:219` | 工作幾年後，家人說該買房了。 | b | 工作幾年後，身邊的人都說該買房了。 | Same pressure. |
| 68 | `lib/sims/spending.ts:33` (hint) | 跟家人住、租雅房或套房，差距很大，但總得有個地方住。 | b | 住宿舍、租雅房或套房，差距很大，但總得有個地方住。 | Same range of choices. |
| 69 | `content/tasks/budgetGap.ts:12`, `:79` | 家人生日禮物 | b | 朋友生日禮物 | Same amount. |
| 70 | `lib/modules.ts:368`, `components/lessons/Module7.tsx:83`, `:102` | 透過附卡在家長監督下練習… | a | (no change) | How 附卡 work: they hang off someone's card. A fact. |
| 71 | `components/lessons/Module6.tsx:91` | 適合未成年人在家長協助下設定 | b | 適合未成年人在法定代理人協助下設定 | Same fact, legal term. |

## C. Kept as they are (class a, not listed row by row)

- 零用錢 without a giver: `lib/prePostQuestions.ts`, `lib/branches.ts`, `content/tasks/riskTolerance.ts`, `content/stations.ts:700`, `content/linePages.ts`, `components/lessons/Module2.tsx`, `Module3.tsx:112`, `Module6.tsx`, `Module8.tsx`. The word does not say who gives it.
- Cash kept at home (放家裡, 現金放在家裡): `lib/modules.ts:140`, `:317`, `lib/sims/savings.ts`, `components/sims/SavingsSim.tsx`, `components/lessons/Module6.tsx:77`, `lib/prePostQuestions.ts:266`. "Home" here is wherever the player lives.
- `content/lines/zuwu.ts:21` 回家看完合約再決定: wherever you live.
- `components/lessons/Module4.tsx:24`, `:149` 家裡的保單: general reading skill. Borderline; Ryan may want these as (b) 身邊的人的保單.
- Legal and sign-up pages (`app/(site)/privacy`, `terms`, `signup`, `lib/legal.ts`): 家長或老師知情. Policy text, outside the session.
- Code comments (`prologueCards.ts:19`, `lifeView.ts:185`, `constants.ts:23`).

## D. Open questions for Ryan and Oliver

1. **Scope.** Build section A only in Phase 1 (my recommendation), or A and B?
2. **生輔老師.** The spec uses it as the stand-in adult. Is it the word the kids at this home use, or do they say 老師, 阿姨 or something else? It appears in rows 6, 13 and 14.
3. **健保 note (row 11).** How are the home's kids insured, so the pay slip note is true for them?
4. **住家裡 in later life.** The adult game offers "住家裡" as the cheapest housing (`lifeView.ts:224`, `:226`, `story.ts:787`, `ActionsStep.tsx:512`, `lib/sims/studentLoan.ts:58` 通勤（住家裡）, `content/stations.ts:135`, `content/lines/qixin.ts:79`, `content/lines/zhiya.ts:203` to `:250`). For a care player that option may not exist. Removing it changes the game's numbers, so it is not in this audit; it matters only if a care session ever reaches age 22.
5. **Row 7** needs a source entry for the 法定代理人 consent rule (勞基法 §46) before it ships.
