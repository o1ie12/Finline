import { NextResponse } from "next/server";
import { readAvatar } from "@/lib/avatar";
import { setStudentAvatar, updateStudentProfile } from "@/lib/db";
import { GUEST_COOKIE } from "@/lib/lifeGame/guest";
import { guestCookieOptions, readGuestCookie } from "@/lib/lifeGame/guestServer";
import { claimGuestLife } from "@/lib/lifeGame/lifeServer";
import { ONBOARDING_VERSION } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";
import { guarded } from "../../respond";

export const runtime = "nodejs";

/**
 * After sign-up: the guest's life on this device becomes the account's
 * (lib/lifeGame/lifeServer.ts claimGuestLife replays the choices on the
 * server). The character comes along when the account has none. The cookie
 * is cleared whatever happens, so it is tried once.
 */
export async function POST() {
  return guarded("life guest claim", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const guest = await readGuestCookie();
    let res: NextResponse;
    if (!guest) {
      res = NextResponse.json({ error: "no_guest_life" }, { status: 404 });
    } else {
      const claimed = await claimGuestLife(student, guest);
      if (claimed.ok) {
        if (!readAvatar(student.avatar)) await setStudentAvatar(student.id, { ...guest.avatar });
        await updateStudentProfile(student.id, { onboardedVersion: ONBOARDING_VERSION });
        res = NextResponse.json({ claimed: true });
      } else {
        // An account with its own life keeps it; a list that doesn't replay is dropped.
        const status = claimed.error === "already_onboarded" ? 409 : claimed.error === "guest_invalid" ? 422 : 500;
        res = NextResponse.json({ error: claimed.error }, { status });
      }
    }
    res.cookies.set(GUEST_COOKIE, "", { ...guestCookieOptions(), maxAge: 0 });
    return res;
  });
}
