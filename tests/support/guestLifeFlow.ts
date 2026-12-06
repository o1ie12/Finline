/**
 * A guest's life carried into a new account, on the dev store. Run by
 * tests/lifeGuest.test.ts in a child process with its own .devstore.json.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_AVATAR } from "@/lib/avatar";
import { createStudent, getStudentBadges } from "@/lib/db";
import { replayGuest, type GuestLife } from "@/lib/lifeGame/guest";
import { claimGuestLife, loadLife } from "@/lib/lifeGame/lifeServer";
import { persist } from "@/lib/lifeGame/server";
import type { StoryAction } from "@/lib/lifeGame/story";

const TWO_MONTHS: StoryAction[] = [
  { type: "onboard", school: { track: "vocational", dept: "商業經營科" } },
  { type: "payday", save: "most" },
  { type: "card", option: "plus" },
  { type: "endMonth" },
  { type: "payday", save: "none" },
  { type: "card", option: "skip" },
  { type: "endMonth" },
];

function ledgerRows(studentId: string): number {
  const file = path.join(process.cwd(), ".devstore.json");
  if (!existsSync(file)) return 0;
  const data = JSON.parse(readFileSync(file, "utf8")) as { score_events?: { student_id: string }[]; student_badges?: { student_id: string }[] };
  return [...(data.score_events ?? []), ...(data.student_badges ?? [])].filter((r) => r.student_id === studentId).length;
}

async function main() {
  const st = await createStudent({ name: "訪客轉帳號", school: "測試高中", grade: "11" });
  const guest: GuestLife = { v: 1, avatar: DEFAULT_AVATAR, actions: TWO_MONTHS };

  // The account's life is the guest's, replayed with the account's own seed.
  const claimed = await claimGuestLife(st, guest);
  assert.ok(claimed.ok, JSON.stringify(claimed));
  const life = await loadLife(st);
  assert.ok(!("error" in life));
  const expected = replayGuest(TWO_MONTHS, { seed: life.state.seed, pensionRate: life.state.pension.rate });
  assert.ok(expected.ok);
  assert.equal(life.story.onboarded, true);
  assert.deepEqual(life.story.school, { track: "vocational", dept: "商業經營科" });
  assert.deepEqual(life.story.prologue, expected.story.prologue);
  assert.deepEqual(life.story.decisions, expected.story.decisions);
  assert.equal(life.story.prologue!.month, 2);
  assert.equal(life.story.prologue!.monthly.phone, 599);

  assert.equal(claimed.ok && claimed.whole, true);

  // The same claim sent twice (a client navigation fetches the redirect, then loads it) is not D8.
  const twice = await claimGuestLife(st, guest);
  assert.ok(twice.ok && twice.whole, JSON.stringify(twice));
  const same = await loadLife(st);
  assert.ok(!("error" in same));
  assert.deepEqual(same.story, life.story);

  // D8: an account that already has a life keeps it, untouched, whatever the device's guest list says.
  const other: GuestLife = { v: 1, avatar: DEFAULT_AVATAR, actions: [{ type: "onboard", school: { track: "general", dept: null } }, { type: "payday", save: "none" }] };
  const again = await claimGuestLife(st, other);
  assert.deepEqual(again, { ok: false, error: "already_onboarded" });
  const kept = await loadLife(st);
  assert.ok(!("error" in kept));
  assert.deepEqual(kept.story, life.story);

  // B5: a tampered list is refused whole; the account starts at month 0 with the guest's school (the character is set by the route).
  const st2 = await createStudent({ name: "改過的訪客", school: "測試高中", grade: "11" });
  const tampered: GuestLife = { v: 1, avatar: DEFAULT_AVATAR, actions: [...TWO_MONTHS.slice(0, 2), { type: "card", option: "free-money" }] };
  const refused = await claimGuestLife(st2, tampered);
  assert.ok(refused.ok && !refused.whole, JSON.stringify(refused));
  const life2 = await loadLife(st2);
  assert.ok(!("error" in life2));
  assert.equal(life2.story.onboarded, true);
  assert.deepEqual(life2.story.school, { track: "vocational", dept: "商業經營科" });
  assert.equal(life2.story.prologue!.month, 0);
  assert.equal(life2.story.decisions.length, 0);

  // No ledger event or 徽章 from a guest's months.
  assert.equal(ledgerRows(st.id), 0);
  assert.deepEqual(await getStudentBadges(st.id), []);

  // The replay's save never awards 徽章, even if a milestone were in it.
  const withBadge = structuredClone(life.state);
  withBadge.story!.milestones = [...withBadge.story!.milestones, "scamRefused"];
  const saved = await persist(life.save, withBadge, { badges: false });
  assert.ok(saved);
  assert.deepEqual(await getStudentBadges(st.id), []);

  console.log("guest life flow: ok");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
