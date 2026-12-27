# Finline care pilot: build spec for Claude Code

Written 27 December 2026 against `main` at `fef8543`. Owner: Oliver (build), Ryan (care home contact, copy review).
Save as `docs/care-pilot.md`. Claude Code reads it at the start of every phase of this spec.

## 0. Read this first

**What changed.** Finline is running its first real pilot with youth aged 15 to 18 who live in a children's care home (安置機構). Many of them will leave care at 18 with no family to fall back on. The session is planned for winter break, **21 January to 10 February 2027**. Code must be on production and tested on the real devices by **15 January**.

**This spec comes before `docs/rebuild.md`.** Pause rebuild Phases 2 to 9 (tabs, landing, games tab, life rework, learn, stock v2, FINLEA games) until the pilot report is written. The rulebook in `CLAUDE.md` and the design rules in `rebuild.md` section 4 still apply in full: no emoji, no 我們, no 證書/認證/證照/資格, numbers only from code or `content/sources.ts`, the ask-first list, money shown with sign and ink.

**Scope rule.** Build only what the session needs. No new look, no redesign of screens the session does not touch, no landing page work. If something outside this spec looks broken, write it in the report instead of fixing it.

**Two hard stops** where Claude Code must stop and wait for Ryan or Oliver:

1. After the copy audit table (Phase 1, step 2).
2. Before any migration or any change to what is stored (ask-first list).

## 1. What we are building

One link the home's 社工 opens on the day. The kids join with a code and a nickname, answer 5 questions, play 4 short games in order, answer the same 5 questions again, and see their result. The 社工 sees how the group did, as averages only. Nothing about any kid is stored beyond a nickname and their answers.

The games already exist. This build:

- removes every line that assumes the player has parents (the `care` audience),
- strings the 4 games into one session with no tabs, no sign-up and no landing page,
- makes those screens easier to use on a phone,
- adds a before/after check,
- later (Phase 3) adds 2 short games about what happens at 18, picked by the 社工.

## 2. Phases

| Phase | Branch | What | Done when |
| --- | --- | --- | --- |
| 1 | `care/copy` | `audience` setting, copy audit, care lines | Owners approved the audit table; default copy unchanged (snapshot test) |
| 2 | `care/session` | Session host + join + playlist + pre/post + 社工 view + friendliness pass + guide | A phone joins with a code and finishes all 4 games and both checks in under 25 minutes, with no account |
| 3 | `care/eighteen` | 2 new short games from the 社工's list | Each game has a source for every fact and passes the game checklist (section 7) |
| 4 | `care/ready` | Device test on the home's devices, fixes, production deploy | The walk in section 10 passes on the real devices |

Phase 3 waits for the 社工's answer. Phases 1, 2 and 4 do not.

## 3. Phase 1: the `care` audience and the copy audit

### 3.1 The setting

- Add `audience: "default" | "care"` to the session/room, not to the user and not as a global flag. A kid never chooses it and never sees it. The 社工 picks it when opening the session (section 4.1), and every screen inside that session reads it.
- Outside a care session, the site behaves exactly as today. A snapshot test proves the default copy did not change.
- Copy that has a care version lives next to the default line, e.g. `{ default: "...", care: "..." }`, with a helper `line(text, audience)`. Do not fork whole files.
- **No word in the UI ever names the situation.** Never show 安置, 孤兒, 弱勢, 院童, 機構 or similar anywhere a kid can see. The care version must look like the same game.

### 3.2 The audit

Find every line that mentions 爸媽, 媽媽, 爸爸, 父母 or 家人, about 70 hits across these files (re-run the search, the list may have grown):

`lib/lifeGame/prologueCards.ts`, `chapters.ts`, `eventText.ts`, `constants.ts`, `lib/sims/fraud.ts`, `lib/sims/spending.ts`, `content/tasks/budgetGap.ts`, `content/lines/*`, `components/lessons/*`, `components/play/PaydayStep.tsx`, `lib/prePostQuestions.ts`, `lib/groups/badgeMoment.ts`, `content/hookReveals.ts`, `content/stations.ts`, `lib/modules.ts`.

Also find lines that assume a home, an allowance from parents, or a family to ask: search 零用錢, 回家, 家裡, 跟家人一起保, 告訴家人.

Classify each hit:

- **(a) Keep.** It states a fact that holds for everyone. Example: 健保 rules about being covered with family are a fact, but the line must not assume *this player* has family.
- **(b) Care version.** Rewrite so the same situation and numbers work for a kid in care. The adult in the scene becomes a 生輔老師, the home's 社工, a boss, a friend, or nobody (the player decides alone).
- **(c) Remove in care.** The line only works with parents and has no natural stand-in.

Examples to get the tone right:

| File | Default | Care |
| --- | --- | --- |
| `prologueCards.ts` (phone card) | 爸媽說：月租從這個月起你自己付。 | 生輔老師說：手機月租從這個月起你自己付。 |
| `fraud.ts` c21 (假檢警) | …偵查不公開，不能告訴家人… | …偵查不公開，不能告訴任何人… |
| 零用錢 lines | Allowance framed as from parents | 零用錢 from the home's monthly allowance, or 每月可以用的錢 |

Output `docs/care-copy-audit.md`: one row per hit with file, line number, original, class (a/b/c), proposed care text, and a one-line reason. **Stop here.** Ryan reads every care line out loud before anything is built (rebuild.md rule). Then implement the approved lines.

### 3.3 Things in care copy to avoid

- No backstory, no "why you are here", no 原生家庭, no reunion with family.
- No fear or pity framing. Same voice as the rest of Finline: short, concrete, a little dry.
- Do not promise help that may not exist for this kid (subsidies, aftercare). Phase 3 handles those with sources.

## 4. Phase 2: the session

### 4.1 Hosting a session (the 社工)

- Route: `/session/host`. Reuse the class-room system in `lib/classRooms.ts` (codes from `ROOM_CODE_ALPHABET`, length 6, idle and keep rules). If a new room `kind` like `"session"` needs a migration, **stop and ask** (ask-first list). Write the migration file but do not apply it; Oliver applies migrations by hand.
- The host page asks only: playlist (one choice for now: 「第一次自己管錢」), audience (`一般` / `自立準備`; the second sets `care`), and a label the 社工 sees only on their own screen. The label must not be stored if it names the home; store a generic label or nothing.
- After creating: show the code large, a short join address (`finlinetw.org/s`), and a button to the 社工 view (4.6). **No QR code containing the code** (existing rule: never put login codes in URLs or QR). A QR to the bare join page is fine.
- Hosting needs a signed-in teacher account (existing teacher flow) so random people cannot open sessions. If the 社工 has no Google account, Ryan or Oliver hosts from their own account on the day.

### 4.2 Joining (the kids)

- Route: `/s` → enter code → enter 暱稱 → start. No account, no Google, no email, no age, no school, no photo.
- Nickname rules: 1 to 8 characters, the existing nickname filter, a hint under the box: 「不要用本名」.
- The join must survive a refresh: keep the session id and progress in `sessionStorage` and on the server so a kid who closes the tab can come back to the same step on the same device.
- Works as a guest. Reuse the guest paths that already exist (`lib/lifeGame/guest.ts`, `/try/scam`) instead of class life rooms, which need sign-in.

### 4.3 The playlist

In this order, each one full screen, with a progress bar `1 / 4` at the top and nothing else in the chrome (no tabs, no header links, no footer):

1. **詐騙：** the scam game (`lib/sims/fraud.ts`). Use a fixed set of 6 cards for the session, chosen so they include the job offer that asks for your account (`c8`, 打工社團) and the 假檢警 card (`c21`, with its care line). Mix scams and normal messages.
2. **薪資單：** the pay slip (`components/documents/Payslip.tsx` + `lib/payroll/payslip.ts`). One question: guess the take-home pay, then see the deductions. Use `payslipFor()` numbers, never typed figures.
3. **租約：** the lease game (`lib/sims/leaseContract.ts`). Find the clause that breaks the rules; its explain text cites the 押金 rule already in that file.
4. **第一個月：** the first month of 人生 (prologue months 0 and 1 as the guest already plays them), with the care lines from Phase 1.

Between games: one screen with one sentence about what just happened and a `下一個` button. No scores between games, no leaderboard, no ranking.

Target time: 20 to 25 minutes for the whole session. If any game runs longer than 7 minutes on a first try, trim it for the session (fewer cards, fewer months), behind the session context only.

### 4.4 Before and after

- 5 questions, the same 5 at the start and at the end, picked from `lib/prePostQuestions.ts`: about one per game, plus one about 人頭帳戶. If a question has a parent-assuming line, use its care version.
- Show the questions one per screen, big buttons. No right/wrong feedback on the first round (so it measures what they knew). On the second round, show the answer and the one-line explain after each.
- End screen: 「你答對的題數：開始 2 題 → 結束 4 題」 with the numbers from their answers, and one sentence. Nothing to share, no certificate words (rule 7).
- Store per session: nickname, answer indexes for round 1 and round 2, step reached, timestamps. Nothing else. Delete with the room after the existing `KEEP_DAYS` (120 days).

### 4.5 Friendliness pass (session screens only)

"Friendly" here means easy, not cute. These kids are 15 to 18; anything that looks made for children reads as an insult. Apply these to every screen inside `/s` and `/session`, and to the 4 games when they run in a session:

- **One sentence per screen.** If a game screen has more, cut it or move it behind a `看說明` tap.
- **Text size:** reading text at least 17px on phones, nothing under 14px.
- **Buttons:** at least 52px tall, full width on phones, the next action always in the same place at the bottom of the screen within thumb reach.
- **One action per screen.** No screen asks for two things at once.
- **Results in words with the number.** 「你每個月多付 200，一年多付 2,400。」 instead of a chart or a score.
- **A way to say "I don't get it."** Every game screen has a small `這是什麼意思？` link that opens one plain sentence (from the game's own explain text). Count how often it is tapped per step (no nickname attached), so we learn which screens confuse people.
- **Wrong answers are not punished.** No red flash, no buzzer, no lost points. Show what would have happened, then let them go on.
- **Slow devices and weak wifi:** each step loads in under 2 seconds on a mid-range Android phone on 4G. No large images or animation libraries on session routes.
- Keep the existing design rules: money in ink with + or −, no white rounded card on a grey page, real documents (pay slip, chat, lease) drawn large.

Do not restyle anything outside the session.

### 4.6 The 社工 view

- Route: `/session/[code]/view`, host only.
- Shows: how many joined, how many finished each step (live, refreshes every 10 seconds), round 1 average vs round 2 average for each question, and which steps had the most `這是什麼意思？` taps.
- **Averages only.** No list of nicknames with scores. If fewer than 5 kids joined, show counts but hide averages (small groups make individuals easy to spot).
- A button to end the session, which stops new joins.

### 4.7 The guide for the 社工

`/session/guide` (public, printable on one A4 page) and `docs/session-guide.md`:

- What the kids will do, in order, with minutes.
- What the 社工 does: open the session, read the code out, watch the view, end it.
- What is stored and for how long, in one sentence.
- What to do if a phone can't load: rejoin with the same code and nickname.
- Three questions to ask the kids after: which game felt most real, which part was confusing, what money problem they worry about at 18.

## 5. Privacy and safety

These kids are minors in state care. The rules are stricter than the rest of the site:

- Ryan gets written permission from the home before the session. No session runs without it.
- No real names, no photos, no screenshots of the 社工 view leaving the room, no free-text answer boxes anywhere in the session (a kid could type their story into one).
- No analytics events that carry a nickname or a code. Step counts and help-tap counts only.
- The session routes are `noindex` and not linked from anywhere on the site.
- Nothing about the session goes on social media or in a pitch without the home's written OK. Numbers in a pitch are group averages only.

## 6. Flags and deploy

- `NEXT_PUBLIC_CARE_PILOT=1` turns on `/s`, `/session/*` and the care lines. On in Preview and in Production (the session runs on the live site), `noindex` on every session route.
- Default users see no change with the flag on.

## 7. Phase 3: two games about turning 18

**Start only when Ryan brings back the 社工's list** of the money problems their kids hit in the first year after leaving care. Pick the top two that can be shown as a short game. Candidates to expect (do not build any until the list confirms it):

- Renting a room with no one to sign as 保證人.
- Opening a bank account and signing a phone contract on your own at 18.
- 健保 after you stop being covered through the home.
- Your first pay going into your own account: what gets taken out, what's left for rent.
- A "job" that only needs your bank account (already in the scam game; may become its own longer game).

**Every game follows this checklist:**

1. One situation, told in one or two sentences, with a real document drawn large (contract, bank form, bill, chat).
2. Two or three choices. Each choice shows what happens next, in words and numbers.
3. One line about why, written for a 17-year-old.
4. Every fact (a rule, a subsidy, an amount, an age, an office to call) comes from a new entry in `content/sources.ts` with an official source link and a `checkedOn` date. If a fact cannot be sourced, it does not go in.
5. Check who the rule actually applies to. Example of a trap: the government's 兒少教育發展帳戶 pays out at 18, but it only covers children born on or after 1 January 2016, so no one aged 15 to 18 today has one. A game teaching it to this group would be wrong.
6. Under 4 minutes. Works in the session playlist (it slots in as step 5 and 6) and on its own.
7. Default and care versions where it matters; most of these games work the same for everyone.
8. Scoring and outcome tests like the other sims.

Write the two game designs as `docs/care-games.md` (situation, choices, outcomes, sources table) and **stop for review** before building.

## 8. Tests

- Default-audience snapshot: every line the audit touched renders exactly as before when `audience` is `default`.
- Care-audience scan: in the session path with `care`, no rendered text contains 爸媽 / 媽媽 / 爸爸 / 父母 / 家人 unless the audit table marked that line (a).
- Banned words scan in the session path: 安置 / 孤兒 / 弱勢 / 院童 / 機構.
- Session flow end to end (Playwright, 375px phone): join with code and nickname, pre-check, 4 games, post-check, end screen. Refresh in the middle of game 2 and land back on game 2.
- 社工 view hides averages when fewer than 5 joined.
- Stored data: a session row holds only the fields in 4.4.
- `npm run check` passes (design and content checks included).

## 9. Report

Each phase writes `docs/archive/care/phase-N-report.md`: what changed, what was skipped and why, screenshots of every session screen at 375px, and open questions.

## 10. The walk before the session (Phase 4)

Ryan and Oliver do this on the home's actual devices (ask the 社工 what the kids will use: own phones, shared tablets, or a computer room):

1. Host a session from a teacher account, choose `自立準備`.
2. Join on the kids' device type with a test nickname.
3. Play the whole thing in one go and time it.
4. Refresh in the middle; confirm it resumes.
5. Read every screen out loud: no parent-assuming line, no word naming the situation, nothing under 14px, every button easy to hit.
6. Check the 社工 view updates and hides averages under 5 joins.
7. End the session and delete the test data.

Fix only what breaks. Then freeze until the session.

## 11. After the session

Write one page: how many joined and finished, before/after averages per question, the steps with the most help taps, the three answers from the 社工's questions, and what the 社工 says is missing. That page decides what gets built next. Do not start a redesign before it exists.

## 12. The prompt to paste into Claude Code

```
Read docs/care-pilot.md and CLAUDE.md. We are doing Phase [N] only.
Work on branch care/[name] off the latest main. Do not merge without my OK.
No migrations applied; if one is needed, write the file and stop to ask.
Follow every stop point in the spec. When the phase is done, run npm run check,
write docs/archive/care/phase-[N]-report.md with 375px screenshots, and list
anything you skipped or are unsure about.
```
