import { NextResponse } from "next/server";
import { readAvatar } from "@/lib/avatar";
import { setStudentAvatar, updateStudentProfile } from "@/lib/db";
import { LIFE_MAIN } from "@/lib/flags";
import { GUEST_COOKIE } from "@/lib/lifeGame/guest";
import { guestCookieOptions, readGuestCookie } from "@/lib/lifeGame/guestServer";
import { claimGuestLife } from "@/lib/lifeGame/lifeServer";
import { ONBOARDING_VERSION } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";

export const runtime = "nodejs";

/**
 * The first signed-in load of /life with a guest life on this device comes
 * here (master fix spec B5, D8). The guest's list is replayed on the server
 * from the account's own fresh story and seed, saved once without 徽章, and
 * the cookie is cleared whatever happens, so it is tried once.
 *   - claimed: the two months are the account's; back to /life.
 *   - refused list: the account starts at month 0 with the guest's
 *     character and school (lib/lifeGame/lifeServer.ts claimGuestLife).
 *   - the account already has a life (D8): it keeps it, and /life says once
 *     「這台裝置上的試玩沒有存進帳號」.
 * Nothing the browser sends is read but the cookie's list of choices.
 */
export async function GET(req: Request) {
  const home = new URL("/life", req.url);
  const done = (to: URL) => {
    const res = NextResponse.redirect(to, 303);
    res.cookies.set(GUEST_COOKIE, "", { ...guestCookieOptions(), maxAge: 0 });
    return res;
  };
  if (!LIFE_MAIN) return done(new URL("/", req.url));
  const student = await getCurrentStudent().catch(() => null);
  if (!student) return NextResponse.redirect(home, 303);
  const guest = await readGuestCookie();
  if (!guest) return NextResponse.redirect(home, 303);
  try {
    const claimed = await claimGuestLife(student, guest);
    if (claimed.ok) {
      if (!readAvatar(student.avatar)) await setStudentAvatar(student.id, { ...guest.avatar });
      await updateStudentProfile(student.id, { onboardedVersion: ONBOARDING_VERSION });
      return done(home);
    }
    if (claimed.error === "already_onboarded") {
      home.searchParams.set("trial", "dropped");
      return done(home);
    }
  } catch (e) {
    console.error("life guest claim failed", e);
  }
  return done(home);
}
