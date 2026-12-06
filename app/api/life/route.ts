import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { lifeView } from "@/lib/lifeGame/lifeView";
import { guarded } from "./respond";

export const runtime = "nodejs";

/** The student's life for the 人生 home screen (created on first visit). */
export async function GET() {
  return guarded("life get", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const life = await loadLife(student);
    if ("error" in life) return NextResponse.json({ error: life.error }, { status: life.error === "life_off" ? 404 : life.error === "stale" ? 409 : 500 });
    return NextResponse.json(lifeView(life.state, life.ctx, life.story, { stationsDone: life.stationsDone }));
  });
}
