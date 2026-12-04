# 人生 Phase 4: tabs, routing, guests

Branch `life/phase-4` (on top of `life/phase-2`). Everything here is behind `NEXT_PUBLIC_LIFE_MAIN`; with it off the tabs and routes are exactly as before.

## Tabs

With the flag on the tab bar is **人生** (`/life`), **練習** (`/practice`), **課程** (`/map`), plus 使用說明 and 設定 as before (設定 now shows on a phone too, since the life simulation's 狀態 tab is gone). `LIFE_SIM` no longer decides the tabs when the flag is on. The brand link in the desktop sidebar goes to `/life`. Shot: `life-phase-4/home-with-tabs-390x844.png`.

## Where people land, and old URLs

| URL | With the flag on |
|---|---|
| `/today` | redirects to `/life` (sign-in, sign-up and every old "home" link land here, so signed-in students land on the life) |
| `/status`, `/moves`, `/dashboard` | redirect to `/life` |
| `/play` | redirects to `/turn` (unchanged) |
| `/turn` | the adult month, once the life reaches 22; before that it redirects to `/life`. Its exit goes to `/life`. |

Checked on the dev server: all six resolve as in the table.

## Guests

A visitor without an account opening `/life` gets the first run (`/life/start`) with the same character and school steps. 開始 keeps the character and school in `localStorage` (`finline:life:guest`) and opens the first chapter's station (消費線 心理站, already an open lesson). Its finish button is 「免費註冊，繼續你的人生」 → `/signup?next=/life`, and its exit goes back to `/life/start`. The quick questions before the chapter are skipped for guests (nothing to store them in).

After sign-up, `/life` → `/life/start` finds the guest data and, without asking again: sends the station's saved result (the same `finline:guest:pending` that `GuestSync` uses), saves the character, starts the life with the chosen school, and opens chapter 1. If the guest passed the station, the chapter shows its questions and then 「完成這一段」. Checked on the dev server: a guest's character (小宇) and school (高職) arrived on the new account's save.

## Class life rooms

`/class/life` is untouched. Team saves never get a story (`loadOrCreateTeam` does not adopt one), so `adultGuard` lets them through exactly as before.

## Checks

`npm run check` and `npm run build` (flag on) pass; `ONLY=life` screen check 19 screens, 0 errors.

## Gaps

- The redirects are page-level (`redirect()` in each page), so with the flag on they render a tiny streamed redirect rather than an HTTP 307. A `proxy.ts` rule would make them 307s; I kept to the pages to avoid a new proxy for a flagged feature.
- A guest who leaves before signing up keeps the character in `localStorage` only on that browser.
