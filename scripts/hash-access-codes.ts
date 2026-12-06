/**
 * Step 3 of the hashed-code rollout (master fix Phase G1): give every
 * student who has a plain access code its hash. Run locally, once, after
 * migration-33 is applied and ACCESS_CODE_SECRET is set in Vercel:
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… ACCESS_CODE_SECRET=… npx tsx scripts/hash-access-codes.ts
 *   … npx tsx scripts/hash-access-codes.ts --apply
 *
 * Without --apply it only counts. ACCESS_CODE_SECRET must be the exact value
 * Vercel has: a different one makes hashes no code will ever match. It is
 * required here, never the local fallback. It prints counts only, never a
 * code or a hash. A row that already has a hash is left alone, so a second
 * run changes nothing (and students who signed in since the deploy already
 * got theirs, lib/db.ts getStudentByCode).
 *
 * Like scripts/seed-historical-prices.ts, it does not import lib/db.ts
 * (server-only); it talks to Supabase directly.
 */
import { createClient } from "@supabase/supabase-js";
import { hashAccessCode } from "../lib/accessCodeHash";

const PAGE = 500;

async function main() {
  const apply = process.argv.includes("--apply");
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret = process.env.ACCESS_CODE_SECRET?.trim();
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  if (!secret || secret.length < 32) throw new Error("Set ACCESS_CODE_SECRET to the value in Vercel (32+ characters).");
  const db = createClient(url, key, { auth: { persistSession: false } });

  let hashed = 0;
  let missing = 0;
  let skipped = 0;
  // Each pass reads the rows still missing a hash; applied rows drop out of
  // the next page, so the loop ends when none are left (or, in a dry run,
  // after one count).
  for (;;) {
    const { data, error } = await db.from("students").select("id, access_code").not("access_code", "is", null).is("access_code_hash", null).limit(PAGE);
    if (error) throw new Error(`read failed: ${error.message} (is migration-33 applied?)`);
    const rows = (data ?? []) as { id: string; access_code: string }[];
    if (!apply) {
      const { count, error: countErr } = await db.from("students").select("id", { count: "exact", head: true }).not("access_code", "is", null).is("access_code_hash", null);
      if (countErr) throw new Error(`count failed: ${countErr.message}`);
      missing = count ?? rows.length;
      break;
    }
    if (rows.length === 0) break;
    let progressed = 0;
    for (const row of rows) {
      const hash = hashAccessCode(row.access_code, secret)!;
      const { data: done, error: upErr } = await db.from("students").update({ access_code_hash: hash }).eq("id", row.id).is("access_code_hash", null).select("id");
      if (upErr) throw new Error(`update failed for one student: ${upErr.message}`);
      if ((done ?? []).length > 0) {
        hashed++;
        progressed++;
      } else skipped++;
    }
    if (progressed === 0) break;
  }

  const { count: left, error: leftErr } = await db.from("students").select("id", { count: "exact", head: true }).not("access_code", "is", null).is("access_code_hash", null);
  if (leftErr) throw new Error(`count failed: ${leftErr.message}`);
  if (apply) {
    console.log(`hashed ${hashed}, already done by a sign-in meanwhile ${skipped}, still missing ${left ?? "?"}.`);
    console.log(left === 0 ? "Every code has its hash. Next: ACCESS_CODES_HASHED_ONLY=1, redeploy, then migration-34." : "Some are still missing: run again.");
  } else {
    console.log(`${missing} student(s) have a plain code and no hash. Run again with --apply to hash them.`);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
