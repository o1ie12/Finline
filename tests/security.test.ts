/**
 * Pass B security review (docs/archive/passes/security-review.md): the two
 * high findings stay fixed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p: string) => fs.readFileSync(p, "utf8");

test("F1: GET /api/session does not look a code up for an address over the miss limit", () => {
  const src = read("app/api/session/route.ts");
  const get = src.slice(src.indexOf("export async function GET"), src.indexOf("export async function POST"));
  const limit = get.indexOf("isLimited(LOGIN_FAILS_PER_IP");
  const lookup = get.indexOf("getStudentByCode(cookieCode)");
  assert.ok(limit > 0 && lookup > 0, "both the limit check and the lookup are in GET");
  assert.ok(limit < lookup, "the limit is checked before the code is looked up");
  assert.match(get, /if \(cookieCode && \(await isLimited\(LOGIN_FAILS_PER_IP, await currentAddress\(\)\)\)\) return res;/);
});

test("F2: the class leaderboard sends no participant id, and checks the room id's shape", () => {
  const src = read("app/api/class/leaderboard/route.ts");
  assert.ok(!/\bid: p\.id\b|participant_id/.test(src), "no participant id leaves the leaderboard");
  assert.match(src, /if \(!isRoomId\(roomId\)\)/);
  assert.ok(!/key=\{p\.id\}/.test(read("components/class/QuizHost.tsx")));
});
