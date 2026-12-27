import { NextResponse } from "next/server";
import { careError, careOff, loadPlayer, playerFromCookie, playerView, readJson } from "@/lib/care/server";

export const runtime = "nodejs";

/**
 * Where this device's player is (docs/care-pilot.md 4.2): from the id the
 * tab kept, or from the device's cookie when the tab was closed.
 */
export async function POST(req: Request) {
  const off = careOff();
  if (off) return off;
  const b = await readJson(req);
  try {
    const found = (await loadPlayer(b?.playerId)) ?? (await loadPlayer(await playerFromCookie()));
    if (!found) return NextResponse.json({ error: "no_player" }, { status: 404 });
    return NextResponse.json(playerView(found.player, found.session));
  } catch (e) {
    return careError(e, "care me failed");
  }
}
