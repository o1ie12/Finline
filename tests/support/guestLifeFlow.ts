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

  // Claiming again: the account keeps its life.
  const again = await claimGuestLife(st, guest);
  assert.deepEqual(again, { ok: false, error: "already_onboarded" });

  // A tampered list is refused whole and the new account stays at the start.
  const st2 = await createStudent({ name: "改過的訪客", school: "測試高中", grade: "11" });
  const tampered: GuestLife = { v: 1, avatar: DEFAULT_AVATAR, actions: [...TWO_MONTHS.slice(0, 2), { type: "card", option: "free-money" }] };
  assert.deepEqual(await claimGuestLife(st2, tampered), { ok: false, error: "guest_invalid" });
  const life2 = await loadLife(st2);
  assert.ok(!("error" in life2));
  assert.equal(life2.story.onboarded, false);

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
