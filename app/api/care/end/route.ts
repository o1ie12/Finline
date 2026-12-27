import { NextResponse } from "next/server";
import { normalizeAccessCode } from "@/lib/accessCode";
import { endCareSession, getCareSessionByCode } from "@/lib/db";
import { getCurrentStudent } from "@/lib/session";
import { careError, careOff, readJson } from "@/lib/care/server";

export const runtime = "nodejs";

/** The host ends a session: no new joins (docs/care-pilot.md 4.6). */
export async function POST(req: Request) {
  const off = careOff();
  if (off) return off;
  const host = await getCurrentStudent();
  if (!host) return NextResponse.json({ error: "no_session" }, { status: 401 });
  const b = await readJson(req);
  const code = typeof b?.code === "string" ? normalizeAccessCode(b.code) : "";
  try {
    const session = code ? await getCareSessionByCode(code) : null;
    if (!session || !(await endCareSession(session.id, host.id))) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return careError(e, "care end failed");
  }
}
