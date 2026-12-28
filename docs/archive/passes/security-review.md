# Security review (Pass B)

28 December 2026, branch `pass/safety`, against `main` at 3109151. Scope from `docs/care-pilot.md` 11.2: every route a guest, a class member or a care session joiner can reach. That is all 63 `app/api/**/route.ts`, `/join/[code]`, `/try/*`, guest life, `/s` and `app/api/care/*`, `proxy.ts`, the session and rate-limit code, and the Next config. There are no server actions (no `"use server"` file).

Risk: **high** means someone can read or change another person's data, take over an account, or try codes with no limit. High findings are fixed in this PR; the rest are listed for later.

## Findings

| # | Risk | Where | How it could be abused | Fix | Status |
| --- | --- | --- | --- | --- | --- |
| F1 | high | `app/api/session/route.ts` GET, with `lib/session.ts` `studentFromCodeCookie` | Past the 30-miss limit, sign-in is refused, but GET looked the cookie's code up again and cleared the cookie only for a wrong code. Sending `Cookie: fs_access_code=<guess>` in a loop and watching for `Set-Cookie … Max-Age=0` tests codes with no limit. A code found that way signs in once the window passes. | Over the limit, GET answers without looking the code up. | **fixed** (1a8dcc4), `tests/security.test.ts` |
| F2 | high | `app/api/class/leaderboard/route.ts` (no sign-in) and `app/api/class/submit/route.ts` | The leaderboard returned every participant's id to anyone with the room id, which is on every student's screen. Submit trusts a participant id taken from the caller's own cookie, and keeps the first hand-in, so anyone in the room could hand in for a classmate first. | The leaderboard sends only the nickname and whether each student handed in, and refuses a room id that is not a UUID. | **fixed** (1a8dcc4), `tests/security.test.ts`, `tests/teachers.test.ts`, `tests/e2e/teachers-e.mjs` |
| F3 | medium | `lib/accessCodeHash.ts` `readUidCookie` / `uidCookieValid` | A bare student UUID in `fs_uid` still signs in for any student with `session_epoch` 0, which is nearly everyone. A student's id reaches their own browser (page props), so a shared computer or a screenshot of devtools is enough. No route was found that hands out another student's id. If `ACCESS_CODE_SECRET` is unset in production, every Google session cookie is a bare id. | When a bare id is accepted, reissue it signed. After a set date (for example 30 days), stop accepting bare ids. Check that `ACCESS_CODE_SECRET` is set in Vercel. | open: a cookie and auth change, needs Oliver's OK |
| F4 | medium | `app/api/care/join/route.ts` (`resume: true`), `care/me`, `care/progress`, `care/help` | Anyone with the session code can "resume" as a classmate's nickname and get their player cookie. From there they can see that player's right counts and move their steps forward first. This is the designed 「是我」 rejoin, and the data is pseudonymous counts. | Allow `resume` only when the device cookie matches, or have the 社工 confirm. Bind progress, help and me to the cookie, not the body. | open: P2's files; a cookie change |
| F5 | medium | `POST /api/session`, `/api/auth/google/link-by-code`, `/api/groups/join`, `/join/[code]` | Wrong-code limits count per address only. Rotating addresses (IPv6, cloud) multiplies the tries. Group codes have 24³ × 1000 = 13.8M values, and `/join/<code>` shows a group's name and size to guests. | Count IPv6 per /64. Add a site-wide miss counter with an alert. Consider longer group codes. | open |
| F6 | low | `lib/rateLimit.ts`, `lib/db.ts` (`class_join_attempts`) | If the limit tables error, limits fall back to per-instance memory or to none, with only a warning in the log. | Fail closed for the code limits, or alert on the warning. | open |
| F7 | low | `app/api/events/route.ts` | The events limit is keyed by the `fs_anon` cookie. A client that drops it gets a new id on every request and can fill `product_events`, skewing the funnel. | Add a per-address limit next to it. | open |
| F8 | low | POST routes that call `req.json()` without checking the content type (`/api/session`, `/api/signup`, …) | A cross-site form posting `text/plain` can sign a visitor into the attacker's account (login CSRF). SameSite=Lax keeps the visitor's own account safe. `life-game/reset` already checks. | One helper that refuses a non-JSON content type, or `Sec-Fetch-Site: cross-site`, on POST. | open |
| F9 | low | `/api/class/leaderboard` (room id shape), `app/api/life/chapter/[key]/route.ts`, `app/(app)/join/[code]/page.tsx` | A malformed id becomes a database error and a 500. A second `decodeURIComponent` on an already-decoded param throws on `%E0`. | Check the UUID shape; drop the second decode. | leaderboard part **fixed** with F2; the rest open |
| F10 | low | `app/api/class/join/route.ts` | Class quiz nicknames skip the name filter care and groups use, and they are shown on the projector. | Reuse `cleanNickname`. | open |
| F11 | low | `lib/db.ts` host token compare | A plain `!==` on a random UUID; timing is not practical over the network. | `timingSafeEqual` if convenient. | open |

## Security headers (11.2, last point)

`next.config.ts` sent no security headers. It now sends on every path (b4b410a):

- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- An enforced `Content-Security-Policy` with only `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`.
- The full policy as `Content-Security-Policy-Report-Only`. It allows same-origin scripts plus `'unsafe-inline'` (the App Router writes its payload inline; a nonce would make every page dynamic) and `'wasm-unsafe-eval'` (Rive under `/life`). It allows Google Fonts styles and font files (Noto Sans TC through `components/FontLink.tsx`), `data:` and `blob:` images (badges, completion card), and `blob:` workers. Development adds `'unsafe-eval'`.

In a dev server, Chrome logged no Report-Only messages on 10 page loads: signed out `/`, `/lines`, `/line/zhapian`, `/try/scam`, `/life`, `/s` and `/session/guide`; signed in `/today`, `/life` and `/session/host`. Production does not have `'unsafe-eval'`. Before switching the full policy to enforcing, read the browser console on a Preview deploy, including `/life` with the character loaded.

## Wrong-code limits: which entry point uses which

- **`refuseIfBlocked` / `wrongCode`** (per device and per address, `class_join_attempts`): `/api/class/join`, `/api/class/life/join`, `GET /api/class/room`, `/api/care/join` (also `check: true`).
- **Per address only** (`lib/rateLimit.ts`): `POST /api/session` and the code cookie on every page; `/api/auth/google/link-by-code` (also per code); `/api/groups/join` and `/join/[code]`.
- **None:** `GET /api/session`. Fixed as F1.
- **Not guessing surfaces:** `care/end` and `care/view` answer 404 unless the caller is the host. `/api/account/code` takes no code (it is bound to the session, 3 per day).

## Checked and found fine

- **Service role:** the service-role client is only in `lib/db.ts` (`import "server-only"`), and no client component imports it. No table or column name comes from a request.
- **Logs and analytics:** no access code, room code, nickname or name goes to `console.*` or to events. The `lib/events.ts` allowlist cannot carry free text, and `logEvent` takes the student id from the session only.
- **Groups:** non-members get a 404; views carry nicknames, never ids; the CSV is owner-only.
- **Class host actions:** close, keep, again and mine are bound to the host session; start checks the host token. Life play needs a session and a participant in that room.
- **Student-owned routes:** coach checks the run is the student's own. The other student routes act only on the student's own row, with enum or zod checks.
- **Guest life:** the cookie is capped and zod-checked, and replayed through the engine. It is claimed once.
- **Google sign-in:** uses PKCE; the pending identity is signed.
- **Malformed bodies:** a non-JSON body gets a 400 everywhere except `/api/events`, which answers 204 by design.
- **`proxy.ts`:** only sets `fs_anon` and `fs_v`.
- **Care hosting:** now an allowlist (`CARE_HOSTS`, c1cbe83). It fails closed when the list is empty. Through F3, someone who knew a host's student id could still act as that host.

## Not sure

- Whether `ACCESS_CODE_SECRET` is set in production (F3), and how many production students still have `session_epoch` 0.
- Whether Rive starts a worker (the Report-Only policy allows `blob:` workers just in case), and whether Vercel already sends HSTS on the custom domain.
