import { NextResponse } from "next/server";
import { createStudent, isNotConfigured, setStudentHome } from "@/lib/db";
import { logEvent } from "@/lib/eventsServer";
import { HOME_COOKIE, homeFromNext, homeHref as homeFor } from "@/lib/home";
import { GUEST_COOKIE } from "@/lib/lifeGame/guest";
import { safeNext } from "@/lib/safeNext";
import {
  ACCESS_COOKIE,
  HAS_SESSION_COOKIE,
  UID_COOKIE,
  accessCookieOptions,
  hasSessionCookieOptions,
  uidCookieFor,
} from "@/lib/session";
import { TABS_V2 } from "@/lib/flags";
import { SIGNUPS_PER_IP, TOO_MANY_SIGNUPS, clientAddress, hit, retryAfterSeconds } from "@/lib/rateLimit";

export const runtime = "nodejs";

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const name = str(b?.name, 40);
  // 06 G5 item 6: school is optional; the column stays not null, so blank is "".
  const school = str(b?.school, 60) ?? "";
  const grade = str(b?.grade, 20);
  // User-flow spec E2: a sign-up from a course page (/lines, /line/…, next=/map) lands on 課程 from then on.
  const next = safeNext(typeof b?.next === "string" ? b.next : undefined);
  const home = homeFromNext(next);

  // Rebuild Phase 2: with the four tabs on, sign-up asks for a nickname only; the grade column keeps "".
  if (!name || (!grade && !TABS_V2)) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }

  try {
    // Five new accounts per network address an hour. Counted before the
    // account is made, in one atomic step, so parallel requests cannot all
    // slip under the limit. Guests (人生's first chapter) need no account.
    if ((await hit(SIGNUPS_PER_IP, clientAddress(req.headers))) > SIGNUPS_PER_IP.max) {
      return NextResponse.json(
        { error: "too_many_signups", message: TOO_MANY_SIGNUPS },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds(SIGNUPS_PER_IP)) } },
      );
    }
    const student = await createStudent({ name, school, grade });
    // Before migration-37 the choice cannot be stored (migration-38 for 遊戲): the student lands on 人生.
    const stored = home !== "life" && (await setStudentHome(student.id, home)) === "ok" ? home : "life";
    const res = NextResponse.json({
      access_code: student.access_code,
      name: student.name,
      destination: homeFor(stored),
    });
    res.cookies.set(ACCESS_COOKIE, student.access_code, accessCookieOptions());
    const uid = uidCookieFor(student);
    if (uid) res.cookies.set(UID_COOKIE, uid, accessCookieOptions());
    res.cookies.set(HAS_SESSION_COOKIE, "1", hasSessionCookieOptions());
    res.cookies.set(HOME_COOKIE, stored, hasSessionCookieOptions());
    await logEvent("signup_done", { had_guest_life: new RegExp(`(?:^|;\\s*)${GUEST_COOKIE}=`).test(req.headers.get("cookie") ?? "") }, { studentId: student.id });
    return res;
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json(
        { error: "backend_not_configured" },
        { status: 503 },
      );
    }
    console.error("signup failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
