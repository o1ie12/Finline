import { NextResponse } from "next/server";
import { accessCodeSecret, signUidCookie } from "@/lib/accessCodeHash";
import { CHANGE_CODE_COPY } from "@/lib/changeCode";
import { changeStudentCode, isNotConfigured } from "@/lib/db";
import { CODE_CHANGES_PER_STUDENT, hit, isLimited, retryAfterSeconds } from "@/lib/rateLimit";
import { ACCESS_COOKIE, UID_COOKIE, accessCookieOptions, getCurrentStudent, readUid } from "@/lib/session";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * POST /api/account/code {confirm:"change"}: 換一組代碼 (master fix Phase G2).
 * A new code replaces the old one and the student's session_epoch moves on,
 * so every other device is signed out: one signed in by the old code finds
 * nobody, one signed in by a signed fs_uid has the old epoch. This device
 * gets the new code cookie (and a new fs_uid if it had one) and sees the
 * code once, in the answer. Needs ACCESS_CODE_SECRET (without it an
 * unsigned fs_uid could not be moved on, and this device would be signed
 * out too) and migration-33 (the epoch).
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "change") return NextResponse.json({ error: "confirm" }, { status: 400, headers: NO_STORE });
  try {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "signed_out" }, { status: 401, headers: NO_STORE });
    if (!student.access_code && !student.access_code_hash) return NextResponse.json({ error: "no_code", message: CHANGE_CODE_COPY.no_code }, { status: 400, headers: NO_STORE });
    if (!accessCodeSecret()) return NextResponse.json({ error: "unavailable", message: CHANGE_CODE_COPY.unavailable }, { status: 503, headers: NO_STORE });
    if (await isLimited(CODE_CHANGES_PER_STUDENT, student.id)) {
      return NextResponse.json({ error: "too_many", message: CHANGE_CODE_COPY.too_many }, { status: 429, headers: { ...NO_STORE, "Retry-After": String(retryAfterSeconds(CODE_CHANGES_PER_STUDENT)) } });
    }
    const changed = await changeStudentCode(student.id);
    if (!changed) return NextResponse.json({ error: "unavailable", message: CHANGE_CODE_COPY.unavailable }, { status: 503, headers: NO_STORE });
    await hit(CODE_CHANGES_PER_STUDENT, student.id);
    const res = NextResponse.json({ ok: true, code: changed.code, name: student.name }, { headers: NO_STORE });
    res.cookies.set(ACCESS_COOKIE, changed.code, accessCookieOptions());
    if (await readUid()) res.cookies.set(UID_COOKIE, signUidCookie(student.id, changed.epoch), accessCookieOptions());
    return res;
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503, headers: NO_STORE });
    console.error("code change failed", e);
    return NextResponse.json({ error: "server_error", message: CHANGE_CODE_COPY.failed }, { status: 500, headers: NO_STORE });
  }
}
