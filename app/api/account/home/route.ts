import { NextResponse } from "next/server";
import { isNotConfigured, setStudentHome } from "@/lib/db";
import { logEvent } from "@/lib/eventsServer";
import { HOME_COOKIE, homeHref, readHome } from "@/lib/home";
import { hit, HOME_CHANGES_PER_STUDENT, isLimited } from "@/lib/rateLimit";
import { getCurrentStudent, hasSessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

/**
 * Where 錢途 opens for this student (user-flow spec E2; migration-37).
 * Body: { home: "life" | "courses" }. Signed in only, 20 changes an hour.
 * Logs home_set on the server and mirrors the choice in fs_home.
 */
export async function POST(req: Request) {
  let body: { home?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const home = readHome(body?.home);
  if (!home) return NextResponse.json({ error: "invalid_home" }, { status: 400 });
  try {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    if (await isLimited(HOME_CHANGES_PER_STUDENT, student.id)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    await hit(HOME_CHANGES_PER_STUDENT, student.id);
    const saved = await setStudentHome(student.id, home);
    if (saved === "not_found") return NextResponse.json({ error: "no_session" }, { status: 401 });
    if (saved === "unavailable") return NextResponse.json({ error: "unavailable" }, { status: 503 });
    await logEvent("home_set", { home }, { studentId: student.id });
    const res = NextResponse.json({ ok: true, home, href: homeHref(home) });
    res.cookies.set(HOME_COOKIE, home, hasSessionCookieOptions());
    return res;
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error("home save failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
