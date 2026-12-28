# Finline care pilot: the full build spec

Written 28 December 2026. Combines and replaces three earlier documents: the care pilot spec (`docs/care-pilot.md`), the parallel passes spec (`docs/passes.md`) and the care content additions. **Save this file over `docs/care-pilot.md`** so anything already pointing at that path reads this version. If `docs/passes.md` exists, delete it in the same commit.

Owners: Oliver (build, reviews, merges), Ryan (care home contact, copy read-aloud, partner and consent work).

---

## 0. First job for Claude Code: find out what is already done

Nobody is sure which parts were already started. Before any new work, run this check from the main repo folder and write `docs/archive/care/status.md`:

1. `git fetch --all`, then list every branch whose name starts with `care/` or `pass/`, local and remote, with its last commit date and message, and whether it is merged into `main`.
2. `git worktree list`.
3. List open and merged PRs whose branch starts with `care/` or `pass/` (`gh pr list --state all`).
4. Check which of these exist on `main` and on each branch: `docs/care-copy-audit.md`, `docs/care-facts.md`, `docs/care-games.md`, `docs/care-content-plan.md`, `docs/session-guide.md`, `docs/runbooks/restore.md`, `docs/archive/care/*`, `docs/archive/passes/*`, the routes `/s`, `/session/host`, `/session/print`, `/session/guide`, `/clinic`, the helper `line(text, audience)`, the flag `NEXT_PUBLIC_CARE_PILOT`, any migration file added after `fef8543`.
5. Run `npm test` with the system clock set to 2027-01-02 (or the test's date override) and record whether `tests/sourcesFresh.test.ts` passes.

Fill this table for every row in section 2 and stop:

| Item | Branch | Status (not started / in progress / waiting for review / merged) | Evidence (file, commit, PR) | Next step |

**Stop and show the table.** Oliver decides which lanes to open next. Do not start, restart or redo a lane that already has a branch; continue it.

---

## 1. Rules for everything in this spec

**What changed.** Finline's first real pilot is with youth aged 15 to 18 who live in a children's care home (安置機構). Many will leave care at 18 with no family to fall back on. The session runs in winter break, **21 January to 10 February 2027**. Code must be on production and tested on the home's real devices by **15 January**.

**This spec comes before `docs/rebuild.md`.** Rebuild Phases 2 to 9 stay paused until the pilot report exists. Landing v2 stays parked. The rulebook in `CLAUDE.md` and the design rules in `rebuild.md` section 4 apply in full: no emoji, no 我們, no 證書/認證/證照/資格, numbers only from code or `content/sources.ts` with `checkedOn`, money in ink with + or −, no ranking by money, never a login code in a URL or QR, the ask-first list.

**Scope rule.** Build only what this spec names. If something outside it looks broken, write it in the report instead of fixing it.

**Working rules.**
- One lane = one git worktree = one branch = one PR: `git worktree add ../finline-<lane> -b <branch>`. Never two lanes in one worktree.
- Do not merge without Ryan's or Oliver's OK.
- No migration is applied. If one is needed, write the file and stop; Oliver applies migrations by hand after a backup.
- Every lane ends with `npm run check` passing and a report: care phases in `docs/archive/care/phase-N-report.md`, other lanes in `docs/archive/passes/<name>-report.md`. Each report: what changed, what was skipped and why, 375px screenshots of any UI touched, open questions.
- If a lane finds something serious outside its scope (a data leak, a wrong legal figure), stop and report it first.

**Hard stops** (Claude Code stops and waits):
1. After the status table (section 0).
2. After the copy audit table (Phase 1).
3. After the care content plan (Phase 1b).
4. After the turning-18 game designs (Phase 3).
5. Before any migration, auth, cookie, storage or data change (ask-first list).

---

## 2. Every lane at a glance

| ID | Branch | What | Can start | Merge order |
| --- | --- | --- | --- | --- |
| B | `pass/safety` | Jan 1 source break, security review, rate limits, flaky tests, restore runbook | **now, urgent: the test breaks in 4 days** | 1 |
| P1 | `care/copy` | `audience` setting, copy audit, care lines | now | 2 |
| P1b | `care/content` | Safety-net fix, "people asking for your stuff" game, documents game, 十八歲之後 track | after the P1 audit is approved | 4 |
| P2 | `care/session` | Session host, join, playlist, before/after, 社工 view, friendliness pass, take-home end screen, guide | after P1 merges | 3 |
| A | `pass/facts` | Official-source fact pack for turning 18 | now | 5 |
| P3 | `care/eighteen` | 2 games from the 社工's list | when the 社工's list arrives | 6 |
| C | `pass/print` | Paper backup of the session | after the P1 audit is approved | 7 |
| D | `pass/speed` | Speed on cheap phones | report now, fixes after P2 merges | 8 |
| E | `pass/a11y` | Accessibility | report now, fixes after P2 merges | 8 |
| I | `pass/impact` | One-page session report | after P2 merges | 9 |
| P4 | `care/ready` | Device walk on the home's devices, fixes, production | after P2 merges, by 15 Jan | before the session |
| F | `pass/content-audit` | Read-only audit of all 54 units | now | fixes later |
| G | `pass/clinic` | Senior phone safety clinic kit | now | 10 |
| H | `pass/landing-v2` | Motion landing behind its flag, off in production | lowest priority | last |

### Who owns which files

| Area | Owned by | Others may |
| --- | --- | --- |
| `lib/lifeGame/*` copy and events, `lib/sims/fraud.ts`, `lib/sims/spending.ts`, `content/tasks/*`, `content/lines/*`, `components/lessons/*`, `components/play/*`, `lib/prePostQuestions.ts`, `lib/groups/badgeMoment.ts`, `content/hookReveals.ts`, `content/stations.ts`, `lib/modules.ts` | P1, then P1b | read only |
| `/s`, `/session/*` (except print), session tables | P2 | read only |
| `content/sources.ts` | A | add entries only, at the end of the file, in a separate commit |
| API routes, rate limits, test infrastructure, `next.config` headers | B | read only |
| `/session/print`, print CSS | C | none |
| `/clinic/*` | G | none |
| `components/landingV2/*` | H | none |

---

## 3. What the pilot is

One link the home's 社工 opens on the day. The kids join with a code and a nickname, answer 5 questions, play 4 short games in order, answer the same 5 questions again, and leave with their own result. The 社工 sees how the group did, as averages only. Nothing about any kid is stored beyond a nickname and their answers.

The games already exist. The build removes every line that assumes the player has parents, fixes places where the game quietly counts on family money, strings 4 games into one session with no tabs and no sign-up, makes those screens easy on a phone, adds a before/after check, and later adds short games about what happens at 18.

---

## 4. Phase 1 (`care/copy`): the `care` audience and the copy audit

### 4.1 The setting

- Add `audience: "default" | "care"` to the session/room, not to the user and not as a global flag. A kid never chooses it and never sees it. The 社工 picks it when opening the session (6.1); every screen inside that session reads it.
- Outside a care session the site behaves exactly as today. A snapshot test proves default copy did not change.
- Care lines live next to the default line, e.g. `{ default: "...", care: "..." }`, read through a helper `line(text, audience)`. Do not fork whole files.
- **No word in the UI ever names the situation.** Never show 安置, 孤兒, 弱勢, 院童, 機構 or similar anywhere a kid can see. The care version must look like the same game.

### 4.2 The audit

Find every line that mentions 爸媽, 媽媽, 爸爸, 父母 or 家人 (about 70 hits; re-run the search) in:

`lib/lifeGame/prologueCards.ts`, `chapters.ts`, `eventText.ts`, `constants.ts`, `lib/sims/fraud.ts`, `lib/sims/spending.ts`, `content/tasks/budgetGap.ts`, `content/lines/*`, `components/lessons/*`, `components/play/PaydayStep.tsx`, `lib/prePostQuestions.ts`, `lib/groups/badgeMoment.ts`, `content/hookReveals.ts`, `content/stations.ts`, `lib/modules.ts`.

Also search 零用錢, 回家, 家裡, 跟家人一起保, 告訴家人.

Classify each hit:
- **(a) Keep.** States a fact that holds for everyone, and does not assume *this player* has family.
- **(b) Care version.** Same situation and numbers; the adult becomes a 生輔老師, the home's 社工, a boss, a friend, or nobody.
- **(c) Remove in care.** Only works with parents and has no natural stand-in.

Tone examples:

| File | Default | Care |
| --- | --- | --- |
| `prologueCards.ts` (phone card) | 爸媽說：月租從這個月起你自己付。 | 生輔老師說：手機月租從這個月起你自己付。 |
| `fraud.ts` c21 (假檢警) | …偵查不公開，不能告訴家人… | …偵查不公開，不能告訴任何人… |
| 零用錢 lines | Allowance from parents | 零用錢 from the home's monthly allowance, or 每月可以用的錢 |

**Also mark every hit where family is a money fallback**: a place where running short is solved, softened or offered help by family (a loan, a gift, moving home, being covered). Give these a column `fallback: yes`. Phase 1b fixes them; Phase 1 only marks them.

Output `docs/care-copy-audit.md`: file, line, original, class, proposed care text, fallback yes/no, one-line reason. **Stop.** Ryan reads every care line out loud. Then implement only the approved lines.

### 4.3 Care copy must avoid

- Backstory, "why you are here", 原生家庭, reunion with family.
- Fear or pity framing. Same voice as the rest of Finline: short, concrete, a little dry.
- Promising help that may not exist for this kid. Phase 1b and Phase 3 handle services, with sources.

---

## 5. Phase 1b (`care/content`): what the care version still lacks

Starts after the Phase 1 audit is approved. Phase 1 changes words; this phase changes what the game teaches where the default version would be wrong for a kid in care.

**Step 1 is a plan only.** Write `docs/care-content-plan.md` covering 5.1 to 5.5, then **stop for review.** Build only what is approved.

### 5.1 Replace the safety net

From the audit's `fallback: yes` rows: in the care audience, family money or help must not rescue the player. Replace it with:
- **An emergency fund the player builds.** A small, visible amount the player can choose to set aside in the first months; when a shortfall event hits, that fund is what covers it, or nothing does.
- **A "who to call" step** when a shortfall is serious (lost job, can't pay rent). The services named come only from confirmed entries in `docs/care-facts.md` (Pass A). If none are confirmed yet, the step says to ask the home's 社工 and names no service.
- Numbers come from the game's existing constants; no new typed figures.

The default audience keeps its current behavior. Tests cover both.

### 5.2 Game: people asking for your stuff

A card game in the style of the fraud game, built from card `c8`'s pattern. Each card is one ask from someone the player knows or just met:
- lend money,
- lend your 身分證 or let someone "borrow" your name,
- be a 保證人,
- lend your bank account or 提款卡,
- lend your phone number or let someone receive a code on your phone.

Each card shows: the message (drawn large, as a chat), two choices, what happens if you say yes (in words and numbers where there are numbers), and one line the player can use to say no. **Every legal consequence (警示帳戶, debt in your name, criminal liability) needs a source in `content/sources.ts` or is marked UNCONFIRMED and left out.** Not about anyone's past; anyone gets asked. Under 4 minutes, 5 or 6 cards. Works in both audiences.

### 5.3 Game: papers in your own hands

A short sorting game: which documents a person needs to hold themselves at 18 (身分證, 健保卡, 存摺 and 印章, 勞保 record, diploma) and where to replace each one. **Blocked until the 社工 confirms** how the home handles the kids' documents. Write the design; do not build it until Ryan marks it unblocked. Replacement offices and fees come only from Pass A sources.

### 5.4 Take-home end screen

Part of Phase 2's end screen (6.4), designed here: the player's own results in plain words with numbers (「你第一個月剩 $1,240」, 「開始答對 2 題，結束答對 4 題」), and a **save as image** button that renders on the device. Nothing uploaded, nothing new stored, no share-to-social buttons, no certificate wording.

### 5.5 The 十八歲之後 track

A playlist of about 6 **existing** units that match the first year after leaving care, in the order things hit: 租屋, 詐騙, 薪資與勞保, 銀行帳戶, 借貸, 健保. Care copy where the audit gave one. It is a playlist file, not new content. Reachable from the session end screen as 「想繼續玩」.

If these units need sign-in today, **stop and ask**: opening them to guests is an auth change (ask-first list). Name the track by its subject; never call it a care or orphan track anywhere.

---

## 6. Phase 2 (`care/session`): the session

### 6.1 Hosting (the 社工)

- Route `/session/host`. Reuse `lib/classRooms.ts` (codes from `ROOM_CODE_ALPHABET`, length 6, idle and keep rules). If a new room `kind` such as `"session"` needs a migration, write the file and **stop**.
- The host page asks only: playlist (one choice for now: 「第一次自己管錢」), audience (`一般` / `自立準備`; the second sets `care`), and a label shown only on the host's screen. Do not store a label that names the home.
- After creating: the code shown large, the join address `finlinetw.org/s`, a button to the 社工 view. **No QR containing the code.** A QR to the bare join page is fine.
- Hosting needs a signed-in teacher account. If the 社工 has none, Ryan or Oliver hosts on the day.

### 6.2 Joining (the kids)

- `/s` → code → 暱稱 → start. No account, email, age, school or photo.
- Nickname: 1 to 8 characters, the existing filter, hint 「不要用本名」.
- Survives a refresh: session id and progress in `sessionStorage` and on the server; a kid who closes the tab returns to the same step on the same device.
- Runs on the existing guest paths (`lib/lifeGame/guest.ts`, `/try/scam`), not class life rooms (they need sign-in).

### 6.3 The playlist

Each step full screen, progress `1 / 4` at the top, no tabs, header links or footer:

1. **詐騙:** `lib/sims/fraud.ts`, a fixed set of 6 cards including `c8` (打工社團, the account job) and `c21` (假檢警, with its care line), scams and normal messages mixed.
2. **薪資單:** `components/documents/Payslip.tsx` + `lib/payroll/payslip.ts`. Guess the take-home pay, then see the deductions. Numbers from `payslipFor()` only.
3. **租約:** `lib/sims/leaseContract.ts`. Find the clause that breaks the rules; its explain cites the 押金 rule in that file.
4. **第一個月:** 人生 prologue months 0 and 1 as guests already play them, with care lines and the Phase 1b safety-net change.

Between steps: one sentence about what just happened and `下一個`. No scores between steps, no leaderboard, no ranking. Target 20 to 25 minutes total; if any step runs over 7 minutes on a first try, trim it inside the session context only. The 5.2 game can be added as an optional step 5 once built.

### 6.4 Before and after, and the end screen

- 5 questions, same 5 at start and end, from `lib/prePostQuestions.ts`: about one per game plus one about 人頭帳戶, care versions where needed.
- One question per screen, big buttons. Round 1: no feedback. Round 2: the answer and its one-line explain after each.
- End screen as in 5.4, plus the 「想繼續玩」 link to the 十八歲之後 track once it exists.
- Store per session: nickname, round 1 and round 2 answer indexes, step reached, timestamps. Nothing else. Deleted with the room after `KEEP_DAYS` (120).

### 6.5 Friendliness pass (session screens only)

Friendly means easy, not cute. These are 15 to 18 year olds; anything that looks made for children reads as an insult.

- One sentence per screen; more goes behind 「看說明」.
- Reading text at least 17px on phones, nothing under 14px.
- Buttons at least 52px tall, full width, the next action always at the bottom within thumb reach.
- One action per screen.
- Results in words with the number: 「你每個月多付 200，一年多付 2,400。」
- A 「這是什麼意思？」 link on every game screen, opening one plain sentence from the game's explain text. Count taps per step, no nickname attached.
- Wrong answers are not punished: no red flash, no buzzer, no lost points.
- Each step loads in under 2 seconds on a mid-range Android phone on 4G. No large images or animation libraries on session routes.
- Existing design rules hold: money in ink with + or −, no white rounded card on a grey page, real documents drawn large.

Do not restyle anything outside the session.

### 6.6 The 社工 view

- `/session/[code]/view`, host only.
- Joined count, finished count per step (refresh every 10 seconds), round 1 vs round 2 average per question, steps with the most help taps.
- **Averages only.** No nicknames with scores. Under 5 joiners: counts shown, averages hidden.
- A button to end the session (stops new joins).

### 6.7 The guide for the 社工

`/session/guide` (public, one printable A4 page) and `docs/session-guide.md`: what the kids do in order with minutes; what the 社工 does; what is stored and for how long, in one sentence; what to do if a phone can't load; three questions to ask the kids afterward (which game felt most real, which part was confusing, what money problem they worry about at 18).

---

## 7. Privacy and safety (all care work)

- Ryan gets the home's written permission before any session, and confirms who signs consent for minors in care (it may be the home or the county, not a parent). No session runs without both.
- No real names, no photos, no screenshots of the 社工 view leaving the room, **no free-text boxes anywhere in the session**.
- No analytics events carrying a nickname or code. Step counts and help-tap counts only.
- Session routes are `noindex` and not linked from anywhere.
- Nothing about the session goes on social media or into a pitch without the home's written OK. Pitch numbers are group averages only.

## 8. Flags and deploy

- `NEXT_PUBLIC_CARE_PILOT=1` turns on `/s`, `/session/*` and the care lines. On in Preview and Production; `noindex` on every session route. Default users see no change.
- `NEXT_PUBLIC_CLINIC=1` for `/clinic` (Pass G). `NEXT_PUBLIC_LANDING_V2` stays off in production (Pass H).

---

## 9. Phase 3 (`care/eighteen`): two games about turning 18

Start only when Ryan brings back the 社工's list of money problems their kids hit in the first year after leaving care. Pick the top two that work as a short game. Expected candidates (build none until the list confirms): renting with no 保證人; opening a bank account and signing a phone contract alone at 18; 健保 after leaving the home's coverage; first pay into your own account and what's left for rent; the account-renting "job" as its own longer game.

Every game:
1. One situation in one or two sentences, with a real document drawn large.
2. Two or three choices, each showing what happens next in words and numbers.
3. One line about why, written for a 17-year-old.
4. Every fact from `content/sources.ts` with an official link and `checkedOn`. No source, no fact.
5. Check who the rule actually covers. Trap example: the 兒少教育發展帳戶 only covers children born on or after 1 January 2016, so nobody aged 15 to 18 today has one.
6. Under 4 minutes; works as session step 5 or 6 and on its own.
7. Default and care versions only where needed.
8. Scoring and outcome tests like the other sims.

Write `docs/care-games.md` (situation, choices, outcomes, sources table) and **stop for review** before building.

---

## 10. Pass A (`pass/facts`): facts for turning 18

Research only, no app code. For an **18-year-old leaving a children's care home (安置機構) in Taiwan**:
- Renting with no 保證人: what a landlord may ask, the 押金 limit, what a standard lease must contain.
- Opening a bank account alone at 18: ID and documents needed, what a first account can and can't do.
- Signing a phone contract alone at 18.
- 健保 after leaving care: who they're insured under, what happens with no job, the cost.
- 勞保 and 勞退 on a first job, part-time included.
- Aftercare and 自立生活 support after 18: what exists, how long, who runs it, how to ask.
- The "lend us your bank account" scam and lending your ID or being a 保證人: 警示帳戶, criminal and debt liability (feeds Phase 1b 5.2).
- Replacing 身分證, 健保卡, 存摺/印章: where and what it costs (feeds 5.3).
- Programs that sound relevant but don't cover this group (e.g. 兒少教育發展帳戶).

Sources: government sites, law.moj.gov.tw, 衛福部, 勞動部, 健保署, 金管會, 內政部, 165. News only as a pointer to an official page.

Output `docs/care-facts.md`: per topic, the rule in plain Chinese a 17-year-old understands, who it covers and who it doesn't, the exact amount or limit, source URL and section, `checkedOn` = today. Unconfirmed items are marked `UNCONFIRMED` and never used. Add confirmed facts to `content/sources.ts` in one separate commit at the end of the file. **Stop** and list open questions for the 社工.

## 11. Pass B (`pass/safety`): safety and reliability. Do this first.

1. **January 1 break.** `tests/sourcesFresh.test.ts` fails on 2027-01-01 because the bond-ETF tax exemption used in `securitiesTax` ends 2026-12-31. Check current law from an official source. Update the source entry and every piece of code and copy that uses it: extended → new end date; not extended → the game stops claiming it. Report exactly what changed.
2. **Security review** of every route a guest, class member or session joiner can reach (`app/api/*`, server actions, `/join/[code]`, `/try/*`, guest life, and `/s` once it exists):
   - input validation on every body and query field;
   - wrong-code rate limits per device and per IP on every code entry point (check the existing `wrongAt` limits cover them all);
   - no route returns another player's or another class's data;
   - no access code, room code or nickname in logs or analytics;
   - service-role Supabase only from server code, never with user-controlled table or column names;
   - security headers in `next.config`: CSP that still allows current fonts and scripts, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`.
   Write `docs/archive/passes/security-review.md`, each finding with risk (high / medium / low), where, how it could be abused, the fix. Fix the high ones in this PR; list the rest.
3. Run the suite 3 times; fix flaky tests. Never delete a test (ask-first list).
4. Write `docs/runbooks/restore.md`: restoring the Supabase database from a backup into a fresh project, step by step. Do not run it on production.

Done when tests pass with the clock at 2027-01-02, high findings are fixed, the runbook exists.

## 12. Pass C (`pass/print`): paper backup

Start after the P1 audit is approved. Route `/session/print?audience=care|default`, `noindex`, unlinked. Print CSS only, A4, black and white, no new libraries. Pages: cover for the 社工 (4 steps, minutes); before-check worksheet; the 6 session fraud cards as cut-outs with 「詐騙」/「正常」 piles; the pay slip with the take-home blank (deductions on the answer page); the lease's 4 clauses, circle the bad one; the first month's choices with a small cash and savings table; after-check; answer pages. Every number and line from the same code as the online version, with a test comparing them. Done when a home printer prints every page cleanly and answers match the online games.

## 13. Pass D (`pass/speed`) and Pass E (`pass/a11y`)

**D now:** Lighthouse (mobile, 4x CPU, slow 4G) on `/try/scam`, guest life start, pay slip and lease routes: LCP, total blocking time, JS per route, 5 biggest chunks, ranked fix list. **After P2 merges:** fix session routes (lazy-load below the fold, no animation libraries, compress or drop images, subset fonts with swap). Done when each session step's first screen shows under 2.5 s and responds to the first tap under 200 ms throttled, with before/after numbers.

**E now:** axe plus a hand check on the 4 session games and the join flow: keyboard-only play, Chinese screen reader labels, focus order and visibility, 4.5:1 text contrast, 52px session tap targets, results in `aria-live`, a button for every drag. **After P2 merges:** fix what it found. Done when axe shows no serious or critical issues on session routes and a whole session works by keyboard.

## 14. Pass I (`pass/impact`): session report page

After P2 merges. `/session/[code]/report`, host only, one printable A4 page: joined, finished, median minutes; before vs after average per question and overall; steps with the most help taps; three blank lines for the 社工's answers; a footer stating what was stored and when it's deleted. Averages only, hidden under 5 joiners, no nicknames. Done when a test session with 6 fake joiners prints a correct page.

## 15. Pass F (`pass/content-audit`): read-only

Read all 12 courses, 54 units, every sim's copy and `content/sources.ts`. Produce `docs/archive/passes/content-audit.md`, one row per issue: figures typed in prose; legal figures with no date or an expired source; facts that changed in 2026 or change on 2027-01-01; voice-rule breaks (`rebuild.md` 4.5: topic headlines, three-adjective lists, 不只是…更是…, 你應該 advice, fear or guilt pitches); banned words, 我們, emoji; parent-assuming lines outside P1's file list; anything reading as investment advice or naming a single stock. Columns: file, line, issue, risk (wrong fact > advice > voice), suggested fix. **No edits.**

## 16. Pass G (`pass/clinic`): senior phone safety clinic kit

For in-person volunteer clinics through the Red Cross network. **First page and hard rule: volunteers never touch passwords, PINs, banking apps or bank settings.** Transfer limits are changed by the senior, at the bank or in their own app.

Static pages under `/clinic`, `noindex`, each with a print version (A4, 18pt minimum for anything a senior reads):
1. Volunteer script: greet, ask before touching the phone, one sentence per step, hand the phone back after each change, what never to do.
2. LINE settings checklist (stop strangers adding by ID or phone number, message filtering if it exists, report and block), **every menu name checked against LINE's official help pages** for iPhone and Android with URL and `checkedOn`; unconfirmed steps left out of print.
3. Seeing and blocking unknown callers on iPhone and Android (official help pages only).
4. 165: what it is, when to call, what to have ready (165's site).
5. Four scripts aimed at seniors (假檢警, 假投資, 假親友借錢, 假客服), one card each: how it sounds, the one question to ask back, who to call. Sourced from 165 or 警政署.
6. Take-home card: 165, a line for a family member's number, three rules in large type.
7. Tally sheet: counts of phones checked and settings changed. No names, phone numbers or ages.

Plain Traditional Chinese for older readers, no English, no slang. Done when every step is sourced or left out and the printed kit is 7 pages or fewer.

## 17. Pass H (`pass/landing-v2`): parked

Build `docs/landing-v2.md` as written, in `components/landingV2/*`, behind `NEXT_PUBLIC_LANDING_V2`, off in production. Lowest priority; stop this lane first if capacity runs short.

---

## 18. Tests across the care work

- Default-audience snapshot: every line the audit touched renders as before with `default`.
- Care scan: in the session with `care`, no rendered text contains 爸媽 / 媽媽 / 爸爸 / 父母 / 家人 unless the audit marked it (a).
- Banned words scan in the session: 安置 / 孤兒 / 弱勢 / 院童 / 機構.
- Safety net: in `care`, no shortfall event is resolved by family; in `default`, behavior unchanged.
- Session end to end (Playwright, 375px): join, pre-check, 4 steps, post-check, end screen, save-as-image works offline-side; refresh mid step 2 lands back on step 2.
- 社工 view and report hide averages under 5 joiners.
- A session row holds only the fields in 6.4.
- `npm run check` passes.

## 19. Phase 4 (`care/ready`): the walk, by 15 January

On the home's actual devices (ask the 社工: own phones, shared tablets or a computer room):
1. Host from a teacher account, choose `自立準備`.
2. Join on the kids' device type with a test nickname.
3. Play the whole session in one go and time it.
4. Refresh in the middle; confirm it resumes.
5. Read every screen out loud: no parent-assuming line, no word naming the situation, nothing under 14px, every button easy to hit.
6. Check the 社工 view updates and hides averages under 5.
7. Print the paper kit once.
8. End the session and delete the test data.

Fix only what breaks, then freeze until the session.

## 20. After the session

One page: joined and finished, before/after averages per question, steps with the most help taps, the 社工's three answers, what the 社工 says is missing. That page decides what's built next. No redesign before it exists.

## 21. Not code (Ryan and Oliver)

- Ryan: message the home this week; get written permission and confirm who signs consent; get the 社工's list of first-year money problems; ask whether the home holds the kids' 身分證, 健保卡 and bank books (unblocks 5.3); ask what devices the kids will use.
- Ryan: find one person who has already left care, through the home or an aftercare group, and pay them for 2 hours to play the session and mark what's wrong. Do this before 15 January.
- Ryan: read every care line and the clinic kit out loud before they merge.
- Ryan: get the Red Cross contact's OK before any clinic runs.
- Oliver: review and merge in section 2's order, Pass B first; run the restore runbook once on a throwaway project.

## 22. Prompts to paste

**First, once, in the main repo folder:**
```
Read CLAUDE.md and docs/care-pilot.md. Do section 0 only: find out what is already done
and write docs/archive/care/status.md with the table. Change no code. Stop and show me the table.
```

**Then one per lane, in its own worktree:**
```
Read CLAUDE.md and docs/care-pilot.md. You are doing [lane ID and name] only, on branch
[branch] in this worktree. If the branch already has work, continue it; do not redo it.
Do not touch files another lane owns (section 2). Do not merge. No migrations applied;
if one is needed, write the file and stop. Follow every stop point. When done: npm run check,
write the report named in section 1 with 375px screenshots where there is UI, and list
anything skipped or unsure.
```
