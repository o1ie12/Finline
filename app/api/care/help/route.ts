import { NextResponse } from "next/server";
import { insertCareHelpTap } from "@/lib/db";
import { isStep } from "@/lib/care/session";
import { careError, careOff, loadPlayer, readJson } from "@/lib/care/server";

export const runtime = "nodejs";

/** One tap on 這是什麼意思？ (docs/care-pilot.md 4.5): counted by session and step, never by player. */
export async function POST(req: Request) {
  const off = careOff();
  if (off) return off;
  const b = await readJson(req);
  if (!isStep(b?.step)) return NextResponse.json({ error: "invalid_step" }, { status: 400 });
  try {
    const found = await loadPlayer(b?.playerId);
    if (!found) return NextResponse.json({ error: "no_player" }, { status: 404 });
    await insertCareHelpTap(found.session.id, b.step as string);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return careError(e, "care help failed");
  }
}
