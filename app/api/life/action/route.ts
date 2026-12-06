import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { lifeAction } from "@/lib/lifeGame/lifeServer";
import { lifeView } from "@/lib/lifeGame/lifeView";
import { badgeNotices } from "@/lib/ledger/server";
import { BAD_JSON, guarded, readJson } from "../respond";

export const runtime = "nodejs";

/**
 * One step of the life before the adult engine: { action } with a story
 * action (lib/lifeGame/story.ts StoryActionSchema). The browser sends a
 * choice id; the money is worked out here.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  if (body === BAD_JSON) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  return guarded("life action", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const res = await lifeAction(student, body);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    // A 徽章 this action earned shows on the phone at once (and on every load until opened).
    const badges = await badgeNotices(student.id, res.life.story);
    return NextResponse.json({ ...lifeView(res.life.state, res.life.ctx, res.life.story, { stationsDone: res.life.stationsDone }), badges });
  });
}
