import { NextResponse } from "next/server";
import { z } from "zod";
import { AvatarSchema } from "@/lib/avatar";
import { LIFE_MAIN } from "@/lib/flags";
import { GUEST_COOKIE, GUEST_MAX_ACTIONS, guestCanAct } from "@/lib/lifeGame/guest";
import { guestCookieOptions, guestCookieValue, playGuest, readGuestCookie, tryGuest } from "@/lib/lifeGame/guestServer";
import { SchoolSchema, StoryActionSchema } from "@/lib/lifeGame/story";
import { getCurrentStudent } from "@/lib/session";
import { BAD_JSON, guarded, readJson } from "../respond";

export const runtime = "nodejs";

const BodySchema = z.union([
  z.object({ start: z.object({ avatar: AvatarSchema, school: SchoolSchema }) }),
  z.object({ action: StoryActionSchema }),
]);

/**
 * 人生 for a guest (lib/lifeGame/guest.ts). POST { start: { avatar, school } }
 * begins a life; POST { action } plays one more step. The cookie holds the
 * list of choices; every request replays it through the engine, so nothing
 * the browser sends is taken as a balance. Nothing is stored.
 */
export async function POST(req: Request) {
  if (!LIFE_MAIN) return NextResponse.json({ error: "life_off" }, { status: 404 });
  const body = await readJson(req);
  if (body === BAD_JSON) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  return guarded("life guest", async () => {
    if (await getCurrentStudent()) return NextResponse.json({ error: "signed_in" }, { status: 409 });
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "invalid_action" }, { status: 400 });

    let avatar;
    let actions;
    if ("start" in parsed.data) {
      avatar = parsed.data.start.avatar;
      actions = [{ type: "onboard" as const, school: parsed.data.start.school }];
    } else {
      const stored = await readGuestCookie();
      const before = stored ? playGuest(stored) : null;
      if (!stored || !before) {
        // Missing, or a list the engine refuses: start over.
        const res = NextResponse.json({ error: "no_guest_life" }, { status: 409 });
        res.cookies.set(GUEST_COOKIE, "", { ...guestCookieOptions(), maxAge: 0 });
        return res;
      }
      if (parsed.data.action.type !== "tourOffer" && !guestCanAct(before.story)) return NextResponse.json({ error: "guest_limit" }, { status: 409 });
      if (stored.actions.length >= GUEST_MAX_ACTIONS) return NextResponse.json({ error: "guest_limit" }, { status: 409 });
      avatar = stored.avatar;
      actions = [...stored.actions, parsed.data.action];
    }

    const played = tryGuest({ v: 1, avatar, actions });
    // The new step was refused (a choice the money can't pay, a wrong phase): the cookie stays as it was.
    if ("error" in played) return NextResponse.json({ error: played.error }, { status: 422 });
    const res = NextResponse.json(played.view);
    res.cookies.set(GUEST_COOKIE, guestCookieValue(avatar, actions), guestCookieOptions());
    return res;
  });
}

/** The guest's life as it stands (404 when there is none). */
export async function GET() {
  if (!LIFE_MAIN) return NextResponse.json({ error: "life_off" }, { status: 404 });
  return guarded("life guest get", async () => {
    const stored = await readGuestCookie();
    const played = stored ? playGuest(stored) : null;
    if (!played) return NextResponse.json({ error: "no_guest_life" }, { status: 404 });
    return NextResponse.json(played.view);
  });
}
