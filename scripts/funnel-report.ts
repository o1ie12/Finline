/**
 * The landing test's funnel (user-flow spec, Phase A4). Run locally, never
 * deployed:
 *
 *   npm run funnel:report -- --from 2027-01-04 --to 2027-01-10
 *
 * Reads product_events with the service-role key (SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY, from the environment or .env.local), prints one
 * row per variant and writes the same as CSV to funnel-reports/ (git-ignored).
 * The events hold no names, codes or schools; this script reads no other
 * table. The math is in lib/funnel.ts (tests/funnel.test.ts).
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { toCsv } from "../lib/pilot/report";
import { funnel, inRange, parseFunnelArgs, type FunnelEvent } from "../lib/funnel";

/** The only columns this script reads. */
export const COLUMNS = "anon_id, student_id, name, props, variant, created_at";
const PAGE = 1000;

async function main() {
  const args = parseFunnelArgs(process.argv.slice(2));
  const file = path.join(process.cwd(), ".env.local");
  if (!process.env.SUPABASE_URL && existsSync(file)) process.loadEnvFile(file);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed");
  const db = createClient(url, key, { auth: { persistSession: false } });
  // A day either side, then cut to Taipei dates in lib/funnel.ts.
  const lo = new Date(`${args.from}T00:00:00+08:00`).toISOString();
  const hi = new Date(new Date(`${args.to}T00:00:00+08:00`).getTime() + 86400_000).toISOString();
  const rows: FunnelEvent[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("product_events").select(COLUMNS).gte("created_at", lo).lt("created_at", hi).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`product_events: ${error.message}`);
    rows.push(...((data ?? []) as FunnelEvent[]));
    if (!data || data.length < PAGE) break;
  }
  const result = funnel(inRange(rows, args.from, args.to));
  console.table(result);
  mkdirSync(args.out, { recursive: true });
  const out = path.join(args.out, `funnel-${args.from}-${args.to}.csv`);
  writeFileSync(out, toCsv(result));
  console.log(`${rows.length} events → ${out}`);
}

if (process.argv[1] && /funnel-report\.ts$/.test(process.argv[1])) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
