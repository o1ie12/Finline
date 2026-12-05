import { NextResponse } from "next/server";
import { createStudent, isNotConfigured } from "@/lib/db";
import {
  ACCESS_COOKIE,
  HAS_SESSION_COOKIE,
  accessCookieOptions,
  hasSessionCookieOptions,
} from "@/lib/session";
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

  if (!name || !grade) {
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
    const res = NextResponse.json({
      access_code: student.access_code,
      name: student.name,
    });
    res.cookies.set(ACCESS_COOKIE, student.access_code, accessCookieOptions());
    res.cookies.set(HAS_SESSION_COOKIE, "1", hasSessionCookieOptions());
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
