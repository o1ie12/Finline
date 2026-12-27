import { NextResponse } from "next/server";
import { touchCareSession, updateCarePlayer } from "@/lib/db";
import { STEPS, cleanAnswers, isStep, stepIndex } from "@/lib/care/session";
import { careError, careOff, loadPlayer, playerView, readJson } from "@/lib/care/server";

export const runtime = "nodejs";

/**
 * A player moves to the next step (docs/care-pilot.md 4.4). Steps only go
 * forward, one at a time. Leaving 開始前 stores the first round's answers,
 * leaving 結束前 the second's; nothing else is stored.
 */
export async function POST(req: Request) {
  const off = careOff();
  if (off) return off;
  const b = await readJson(req);
  try {
    const found = await loadPlayer(b?.playerId);
    if (!found) return NextResponse.json({ error: "no_player" }, { status: 404 });
    const { player, session } = found;
    const from = isStep(player.step) ? player.step : "pre";
    const to = b?.step;
    if (!isStep(to)) return NextResponse.json({ error: "invalid_step" }, { status: 400 });
    // Already there (a retry after a lost answer): say where they are.
    if (stepIndex(to) <= stepIndex(from)) return NextResponse.json(playerView(player, session));
    if (stepIndex(to) !== stepIndex(from) + 1) return NextResponse.json({ error: "skip" }, { status: 409 });

    const patch: Parameters<typeof updateCarePlayer>[1] = { step: to };
    if (from === "pre" || from === "post") {
      const answers = cleanAnswers(b?.answers);
      if (!answers) return NextResponse.json({ error: "invalid_answers" }, { status: 400 });
      patch[from] = answers;
    }
    if (to === STEPS[STEPS.length - 1]) patch.finished_at = new Date().toISOString();
    const next = await updateCarePlayer(player.id, patch);
    await touchCareSession(session.id);
    return NextResponse.json(playerView(next ?? player, session));
  } catch (e) {
    return careError(e, "care progress failed");
  }
}
