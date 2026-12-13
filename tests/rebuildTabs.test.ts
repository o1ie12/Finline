/**
 * Rebuild Phase 2 (docs/rebuild.md section 5): the four tabs, 遊戲 as a home,
 * the sign-up ask, longer login codes and the site-wide wrong-code limit.
 * Everything here is pure; the flag is off in the test run, so each helper
 * is called with the flag passed in.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NEW_CODE_LENGTH, OLD_CODE_LENGTH, generateAccessCode, isValidAccessCodeShape, newCodeLength, normalizeAccessCode } from "@/lib/accessCode";
import { activeTab } from "@/lib/activeTab";
import { ASK_AFTER_GAMES, GUEST_PLAYS_KEY, NO_PLAYS, afterDecline, afterGame, askNow, loadGuestPlays, readGuestPlays, saveGuestPlays } from "@/lib/guestPlays";
import { homeFromNext, homeHref, homeLabel, readHome } from "@/lib/home";
import { CODE_LOGIN_PAUSED, LOGIN_FAILS_PER_IP, LOGIN_FAILS_SITE, TOO_MANY_TRIES, limitKey, shutBy, shutMessage, SITE } from "@/lib/rateLimitCore";

const ROOT = join(__dirname, "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

const V2_TABS = ["/", "/games", "/life", "/map"];

test("the four tabs: which tab a page belongs to", () => {
  assert.equal(activeTab("/", "", V2_TABS), "/");
  assert.equal(activeTab("/games", "", V2_TABS), "/games");
  assert.equal(activeTab("/try/scam", "", V2_TABS), "/games");
  assert.equal(activeTab("/invest-replay", "", V2_TABS), "/games");
  assert.equal(activeTab("/line/zhapian/simulation", "?practice=1", V2_TABS), "/games");
  assert.equal(activeTab("/line/zhapian/end", "?practice=1", V2_TABS), "/games");
  assert.equal(activeTab("/line/zhapian/end", "", V2_TABS), "/map");
  // 組隊 opens from 遊戲.
  assert.equal(activeTab("/groups", "", V2_TABS), "/games");
  assert.equal(activeTab("/groups/abc", "", V2_TABS), "/games");
  assert.equal(activeTab("/join/abc", "", V2_TABS), "/games");
  assert.equal(activeTab("/life", "", V2_TABS), "/life");
  assert.equal(activeTab("/life/start", "", V2_TABS), "/life");
  assert.equal(activeTab("/map", "", V2_TABS), "/map");
  assert.equal(activeTab("/lines", "", V2_TABS), "/map");
  assert.equal(activeTab("/line/zhapian", "", V2_TABS), "/map");
  assert.equal(activeTab("/transfer/x", "", V2_TABS), "/map");
  // 首頁 is the landing only: no other page lights it.
  for (const p of ["/about", "/teachers", "/signup", "/settings", "/privacy"]) assert.equal(activeTab(p, "", V2_TABS), null, p);
});

test("the older tab lists read as before", () => {
  const tabs = ["/life", "/practice", "/map", "/groups"];
  assert.equal(activeTab("/line/zhiya/simulation", "?practice=1", tabs), "/practice");
  assert.equal(activeTab("/line/zhiya/end", "?practice=1", tabs), "/map");
  assert.equal(activeTab("/groups", "", tabs), "/groups");
  assert.equal(activeTab("/join/abc", "", tabs), "/groups");
  assert.equal(activeTab("/lines", "", tabs), null);
  assert.equal(activeTab("/", "", tabs), null);
});

test("home: 遊戲 is a home with the four tabs, and only then", () => {
  assert.equal(readHome("games"), "games");
  assert.equal(readHome("life"), "life");
  assert.equal(readHome("courses"), "courses");
  assert.equal(readHome("map"), null);
  assert.equal(readHome(undefined), null);
  assert.equal(homeHref("games", true), "/games");
  // Flag off: there is no 遊戲 page, so the student lands on 人生.
  assert.equal(homeHref("games", false), homeHref("life", false));
  assert.equal(homeHref("courses", true), "/map");
  // A student who already has a home keeps it with the flag on.
  assert.equal(homeHref("life", true), homeHref("life", false));
  assert.equal(homeHref(null, true), homeHref("life", true));
  assert.equal(homeLabel("games", true), "回到遊戲");
  assert.equal(homeLabel("games", false), homeLabel("life", false));
  assert.equal(homeLabel("courses", true), "回到課程");
});

test("home: what a new account starts with, from where it signed up", () => {
  for (const v2 of [true, false]) {
    assert.equal(homeFromNext("/lines", v2), "courses");
    assert.equal(homeFromNext("/line/zhapian?x=1", v2), "courses");
    assert.equal(homeFromNext("/map", v2), "courses");
    assert.equal(homeFromNext("/life", v2), "life");
    assert.equal(homeFromNext("/life/start?from=game", v2), "life");
  }
  assert.equal(homeFromNext(null, false), "life");
  assert.equal(homeFromNext("/games", false), "life");
  assert.equal(homeFromNext(null, true), "games");
  assert.equal(homeFromNext("/games", true), "games");
  assert.equal(homeFromNext("/groups", true), "games");
  // /lifestyle is not the life.
  assert.equal(homeFromNext("/lifestyle", true), "games");
});

test("login codes: a new one is 8 characters with a letter and a digit; 6 still reads", () => {
  assert.equal(newCodeLength(true), NEW_CODE_LENGTH);
  assert.equal(newCodeLength(false), OLD_CODE_LENGTH);
  assert.equal(NEW_CODE_LENGTH, 8);
  assert.equal(OLD_CODE_LENGTH, 6);
  for (let i = 0; i < 300; i++) {
    const code = generateAccessCode(NEW_CODE_LENGTH);
    assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
    assert.match(code, /[A-Z]/);
    assert.match(code, /[2-9]/);
    assert.ok(isValidAccessCodeShape(code));
  }
  for (let i = 0; i < 50; i++) assert.match(generateAccessCode(OLD_CODE_LENGTH), /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  assert.ok(isValidAccessCodeShape("ABC234"));
  assert.ok(isValidAccessCodeShape("ABCD2345"));
  for (const bad of ["ABC23", "ABCD234", "ABCD23456", "ABCD234O", "abcd2345", ""]) assert.equal(isValidAccessCodeShape(bad), false, bad);
});

test("login codes: what was typed, cleaned", () => {
  assert.equal(normalizeAccessCode(" abcd-2345 ", 8), "ABCD2345");
  assert.equal(normalizeAccessCode("abc 234", 8), "ABC234");
  assert.equal(normalizeAccessCode("abcd23456789", 8), "ABCD2345");
  // A class room code stays 6.
  assert.equal(normalizeAccessCode("room01xx", 6), "ROOM01");
  assert.equal(normalizeAccessCode("", 8), "");
});

test("wrong codes: the address's limit first, then the site's, and only with the flag", () => {
  const ip = LOGIN_FAILS_PER_IP.max;
  const site = LOGIN_FAILS_SITE.max;
  assert.equal(shutBy(0, 0, true), null);
  assert.equal(shutBy(ip - 1, site - 1, true), null);
  assert.equal(shutBy(ip, 0, true), LOGIN_FAILS_PER_IP);
  assert.equal(shutBy(0, site, true), LOGIN_FAILS_SITE);
  assert.equal(shutBy(ip, site, true), LOGIN_FAILS_PER_IP);
  assert.equal(shutBy(0, site * 10, false), null);
  assert.equal(shutBy(ip, site, false), LOGIN_FAILS_PER_IP);
  assert.equal(shutMessage(LOGIN_FAILS_PER_IP), TOO_MANY_TRIES);
  assert.equal(shutMessage(LOGIN_FAILS_SITE), CODE_LOGIN_PAUSED);
  assert.ok(LOGIN_FAILS_SITE.max > LOGIN_FAILS_PER_IP.max, "one address cannot shut the site alone inside its own window");
  // The site's counter is one key, and holds nothing of what it counts.
  const key = limitKey(LOGIN_FAILS_SITE, SITE);
  assert.match(key, /^login-all:[0-9a-f]{40}$/);
  assert.notEqual(key, limitKey(LOGIN_FAILS_PER_IP, SITE));
});

test("the sign-up ask: after the second finished game, once, never to a student", () => {
  assert.equal(ASK_AFTER_GAMES, 2);
  let p = NO_PLAYS;
  assert.equal(askNow(p, false), false);
  p = afterGame(p);
  assert.equal(askNow(p, false), false);
  p = afterGame(p);
  assert.equal(askNow(p, false), true);
  assert.equal(askNow(p, true), false);
  const no = afterDecline(p);
  assert.equal(askNow(no, false), false);
  assert.equal(askNow(afterGame(no), false), false);
  assert.equal(afterGame(no).finished, 3);
  assert.deepEqual(NO_PLAYS, { finished: 0, declined: false });
});

test("the sign-up ask: what is stored is a count and one flag, checked on the way back", () => {
  assert.deepEqual(readGuestPlays(null), NO_PLAYS);
  assert.deepEqual(readGuestPlays("not json"), NO_PLAYS);
  assert.deepEqual(readGuestPlays('{"finished":-1}'), NO_PLAYS);
  assert.deepEqual(readGuestPlays('{"finished":1.5}'), NO_PLAYS);
  assert.deepEqual(readGuestPlays('{"finished":"2"}'), NO_PLAYS);
  assert.deepEqual(readGuestPlays('{"finished":2}'), { finished: 2, declined: false });
  assert.deepEqual(readGuestPlays('{"finished":2,"declined":true,"name":"x"}'), { finished: 2, declined: true });
  assert.equal(readGuestPlays('{"finished":1000000}').finished, 999);
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  assert.deepEqual(loadGuestPlays(store), NO_PLAYS);
  saveGuestPlays(afterGame(loadGuestPlays(store)), store);
  saveGuestPlays(afterGame(loadGuestPlays(store)), store);
  assert.deepEqual(loadGuestPlays(store), { finished: 2, declined: false });
  assert.deepEqual(Object.keys(JSON.parse(kept.get(GUEST_PLAYS_KEY)!)).sort(), ["declined", "finished"]);
  // A tab that cannot store: nothing throws, the count is fresh.
  const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
  assert.deepEqual(loadGuestPlays(broken), NO_PLAYS);
  assert.deepEqual(saveGuestPlays({ finished: 1, declined: false }, broken), { finished: 1, declined: false });
  assert.deepEqual(loadGuestPlays(null), NO_PLAYS);
});

test("wiring: everything new sits behind NEXT_PUBLIC_TABS_V2", () => {
  const bar = read("components/ui/TabBar.tsx");
  const v2 = bar.slice(bar.indexOf("TABS_V2\n  ?"), bar.indexOf(": LIFE_MAIN"));
  assert.deepEqual([...v2.matchAll(/href: "([^"]+)", label: "([^"]+)"/g)].map((m) => `${m[2]} ${m[1]}`), ["首頁 /", "遊戲 /games", "人生 /life", "課程 /map"]);
  assert.match(read("app/(app)/(tabs)/practice/page.tsx"), /if \(TABS_V2\) redirect\("\/games"\)/);
  assert.match(read("app/(app)/(tabs)/games/page.tsx"), /if \(!TABS_V2\) notFound\(\)/);
  assert.match(read("app/(site)/layout.tsx"), /if \(TABS_V2\)/);
  // Sign-up asks for the grade unless the flag is on.
  assert.match(read("app/api/signup/route.ts"), /!name \|\| \(!grade && !TABS_V2\)/);
  // The site-wide limit and the signed cookie beside a code session are the flag's too.
  assert.match(read("lib/rateLimit.ts"), /TABS_V2 \? countOf\(LOGIN_FAILS_SITE, SITE\) : 0/);
  assert.match(read("lib/rateLimit.ts"), /TABS_V2 \? hit\(LOGIN_FAILS_SITE, SITE\) : null/);
  assert.match(read("lib/session.ts"), /if \(!TABS_V2 \|\| !accessCodeSecret\(\)\) return null/);
  assert.match(read("lib/codeLength.ts"), /CODE_LENGTHS: readonly number\[\] = TABS_V2 \? \[OLD_CODE_LENGTH, NEW_CODE_LENGTH\] : \[OLD_CODE_LENGTH\]/);
  // A visitor is never offered the tour with the flag on: it comes after sign-up.
  assert.match(read("components/life/LifeHome.tsx"), /v\.tourOffer && !\(TABS_V2 && guest\)/);
});

test("an access code is never logged, keyed or put in a URL by the new code", () => {
  for (const f of ["lib/rateLimit.ts", "lib/session.ts", "app/api/session/route.ts", "app/api/signup/route.ts", "components/onboarding/KeepProgress.tsx", "lib/guestPlays.ts"]) {
    const src = read(f);
    for (const m of src.matchAll(/console\.(log|warn|error|info)\(([^;]*)\);/g)) assert.doesNotMatch(m[2], /code\b|access_code|cookieCode/, `${f}: ${m[0]}`);
  }
  const keep = read("components/onboarding/KeepProgress.tsx");
  assert.doesNotMatch(keep, /localStorage|sessionStorage|track\(/);
  assert.doesNotMatch(keep, /href=\{[^}]*code/);
  // The site-wide counter counts under one fixed subject, never under a code.
  assert.match(read("lib/rateLimit.ts"), /hit\(LOGIN_FAILS_SITE, SITE\)/);
});

test("migration 38: up and down files, in the harness, and the fallback before it", () => {
  const up = read("supabase/migration-38-student-home-games.sql");
  const down = read("supabase/migration-38-student-home-games-down.sql");
  assert.match(up, /check \(home in \('life', 'courses', 'games'\)\)/);
  assert.doesNotMatch(up.replace(/--.*$/gm, ""), /update |delete |drop column|drop table/i);
  assert.match(down, /update public\.students set home = 'life' where home = 'games'/);
  assert.match(down, /check \(home in \('life', 'courses'\)\)/);
  const harness = read("supabase/test/run-redesign-migrations.sh");
  assert.match(harness, /migration-38-student-home-games\.sql/);
  assert.match(harness, /migration-38-student-home-games-down\.sql/);
  assert.match(read("lib/db.ts"), /home === "games" && error\?\.code === "23514"/);
  assert.ok(existsSync(join(ROOT, "supabase/migration-37-student-home.sql")));
});

test("人生 keeps the tabs on its first-run screen, and 全螢幕 is the way to put them away", () => {
  const start = read("app/(app)/life/start/page.tsx");
  assert.match(start, /if \(TABS_V2\) return <TabFrame next="\/life">/);
  assert.match(start, /if \(TABS_V2\) return <TabFrame>/);
  const toggle = read("components/life/FullScreen.tsx");
  // Nothing is stored, and leaving the screen brings the tabs back.
  assert.doesNotMatch(toggle.replace(/\/\*[\s\S]*?\*\//g, ""), /localStorage|sessionStorage|cookie/);
  assert.match(toggle, /return \(\) => \{[\s\S]*removeAttribute\(ATTR\)/);
  assert.match(read("app/(app)/(tabs)/tabs.module.css"), /:global\(\[data-life-full\]\) \.frame > :not\(\.screen\)/);
  assert.match(read("components/life/LifeHome.tsx"), /TABS_V2 \? <FullScreenToggle/);
});
