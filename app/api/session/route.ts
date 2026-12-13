import { NextResponse } from "next/server";
import { getStudentByCode, isNotConfigured } from "@/lib/db";
import {
  ACCESS_COOKIE,
  UID_COOKIE,
  HAS_SESSION_COOKIE,
  MODE_COOKIE,
  accessCookieOptions,
  hasSessionCookieOptions,
  getCurrentStudent,
  readAccessCode,
  readUid,
  uidCookieFor,
} from "@/lib/session";
import { CODE_LENGTHS, normalizeAccessCode } from "@/lib/accessCode";
import { readAvatar } from "@/lib/avatar";
import { TABS_V2 } from "@/lib/flags";
import { homeFor } from "@/lib/modeModel";
import { HOME_COOKIE } from "@/lib/home";
import { clientAddress, codeLoginShut, countWrongCode, currentAddress, retryAfterSeconds, shutMessage } from "@/lib/rateLimit";

export const runtime = "nodejs";

// Current session (used by the client to know sign-in state). The access
// code is not in it: a script on the page must not be able to read the code
// the httpOnly cookie hides. It is shown once at signup and on 設定.
export async function GET() {
  try {
    const student = await getCurrentStudent();
    const res = NextResponse.json({
      // Rebuild Phase 2: the student's own character, for the shared frame's 設定 link on a public page.
      student: student ? (TABS_V2 ? { name: student.name, avatar: readAvatar(student.avatar) } : { name: student.name }) : null,
    });
    // A code cookie that matches no one (an old or made-up code) is cleared
    // here, so it is not counted as a wrong code on every page after this.
    // A real code refused only because its address is over the limit keeps
    // its cookie.
    // While code login is shut for this address (or the site), nothing is
    // looked up here either: a cleared cookie would say "wrong code".
    const cookieCode = student ? null : await readAccessCode();
    if (cookieCode && !(await codeLoginShut(await currentAddress())) && !(await getStudentByCode(cookieCode))) {
      res.cookies.set(ACCESS_COOKIE, "", { ...accessCookieOptions(), maxAge: 0 });
      res.cookies.set(HAS_SESSION_COOKIE, "", { ...hasSessionCookieOptions(), maxAge: 0 });
    }
    // Rebuild Phase 2: a code session gains the signed fs_uid, so it stays
    // signed in while code login is shut site-wide (lib/rateLimitCore.ts).
    const uid = student && !(await readUid()) ? uidCookieFor(student) : null;
    if (uid) res.cookies.set(UID_COOKIE, uid, accessCookieOptions());
    return res;
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json(
        { error: "backend_not_configured" },
        { status: 503 },
      );
    }
    console.error("session get failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

// Resume on another device by entering the access code.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const raw = (body as Record<string, unknown>)?.access_code;
  const code = normalizeAccessCode(typeof raw === "string" ? raw : "");
  if (!code) {
    return NextResponse.json({ error: "missing_code" }, { status: 400 });
  }

  try {
    // Wrong codes are counted per network address (lib/rateLimit.ts); past
    // the limit no code is looked up, right or wrong, until the window ends.
    const address = clientAddress(req.headers);
    const shut = await codeLoginShut(address);
    if (shut) {
      return NextResponse.json(
        { ok: false, error: "too_many_attempts", message: shutMessage(shut) },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds(shut)) } },
      );
    }
    // A code is 6 characters (an older account) or 8; any other length is
    // wrong without a lookup, and counts as a wrong code all the same.
    const student = CODE_LENGTHS.includes(code.length) ? await getStudentByCode(code) : null;
    if (!student) {
      await countWrongCode(address);
      return NextResponse.json(
        { ok: false, error: "not_found" },
        { status: 404 },
      );
    }
    const res = NextResponse.json({
      ok: true,
      student: { name: student.name },
      // The server knows the stored mode; the client should not have to guess
      // where to land or duplicate the default.
      destination: homeFor(student.home),
    });
    res.cookies.set(ACCESS_COOKIE, code, accessCookieOptions());
    const uid = uidCookieFor(student);
    if (uid) res.cookies.set(UID_COOKIE, uid, accessCookieOptions());
    res.cookies.set(HAS_SESSION_COOKIE, "1", hasSessionCookieOptions());
    res.cookies.set(HOME_COOKIE, student.home ?? "life", hasSessionCookieOptions());
    // Mirror the stored mode so a returning student lands on the destination
    // they last chose. Cleared when they have not chosen one yet.
    if (student.mode) {
      res.cookies.set(MODE_COOKIE, student.mode, hasSessionCookieOptions());
    } else {
      res.cookies.set(MODE_COOKIE, "", { ...hasSessionCookieOptions(), maxAge: 0 });
    }
    return res;
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json(
        { error: "backend_not_configured" },
        { status: 503 },
      );
    }
    console.error("session post failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

// Sign out on this device.
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ACCESS_COOKIE, "", { ...accessCookieOptions(), maxAge: 0 });
  res.cookies.set(UID_COOKIE, "", { ...accessCookieOptions(), maxAge: 0 });
  res.cookies.set(HAS_SESSION_COOKIE, "", {
    ...hasSessionCookieOptions(),
    maxAge: 0,
  });
  res.cookies.set(HOME_COOKIE, "", { ...hasSessionCookieOptions(), maxAge: 0 });
  return res;
}
