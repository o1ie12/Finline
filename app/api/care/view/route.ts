import { NextResponse } from "next/server";
import { normalizeAccessCode } from "@/lib/accessCode";
import { getCareSessionByCode, listCareHelpSteps, listCarePlayers } from "@/lib/db";
import { getCurrentStudent } from "@/lib/session";
import { summarize, isStep } from "@/lib/care/session";
import { careError, careOff, sessionOpen } from "@/lib/care/server";

export const runtime = "nodejs";

/** The 社工 view's numbers (docs/care-pilot.md 4.6): host only, counts and averages, never a nickname. */
export async function GET(req: Request) {
  const off = careOff();
  if (off) return off;
  const host = await getCurrentStudent();
  if (!host) return NextResponse.json({ error: "no_session" }, { status: 401 });
  const code = normalizeAccessCode(new URL(req.url).searchParams.get("code") ?? "");
  try {
    const session = code ? await getCareSessionByCode(code) : null;
    if (!session || session.host_student_id !== host.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const [players, help] = await Promise.all([listCarePlayers(session.id), listCareHelpSteps(session.id)]);
    const summary = summarize(
      players.map((p) => ({ step: isStep(p.step) ? p.step : "pre", pre: p.pre, post: p.post })),
      help,
    );
    return NextResponse.json({ code: session.code, audience: session.audience, open: sessionOpen(session), summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return careError(e, "care view failed");
  }
}
