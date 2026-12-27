import { NextResponse } from "next/server";
import { normalizeAccessCode } from "@/lib/accessCode";
import { refuseIfBlocked, wrongCode } from "@/lib/classGuard";
import { getCareSessionByCode, insertCarePlayer, listCarePlayers, touchCareSession } from "@/lib/db";
import { NICKNAME_COPY, cleanNickname, sameNickname } from "@/lib/care/session";
import { careError, careOff, playerFromCookie, playerView, readJson, sessionOpen, withPlayerCookie } from "@/lib/care/server";

export const runtime = "nodejs";

/**
 * A player joins with the code and a nickname (docs/care-pilot.md 4.2). No
 * account. A nickname already in the session is the same player coming back
 * when this device joined as them, or when the player says 「是我」 (`resume`).
 */
export async function POST(req: Request) {
  const off = careOff();
  if (off) return off;
  const b = await readJson(req);
  const code = typeof b?.code === "string" ? normalizeAccessCode(b.code) : "";
  if (code.length !== 6) return NextResponse.json({ error: "invalid_code", message: "代碼是 6 個字。" }, { status: 400 });
  const nick = cleanNickname(b?.nickname);
  try {
    const blocked = await refuseIfBlocked(req);
    if (blocked) return blocked;
    const session = await getCareSessionByCode(code);
    if (!session) return wrongCode(req);
    if (!sessionOpen(session)) return NextResponse.json({ error: "closed", message: "這個場次已經結束了。" }, { status: 410 });
    // The code alone: the device checks it before asking for a nickname.
    if (b?.check === true) return NextResponse.json({ ok: true });
    if (!nick.ok) return NextResponse.json({ error: "invalid_nickname", message: NICKNAME_COPY[nick.problem] }, { status: 400 });

    const players = await listCarePlayers(session.id);
    const same = players.find((p) => sameNickname(p.nickname, nick.nickname));
    if (same) {
      const mine = (await playerFromCookie()) === same.id;
      if (!mine && b?.resume !== true) return NextResponse.json({ error: "nickname_taken", message: "這個暱稱已經有人用了。是你嗎？" }, { status: 409 });
      return withPlayerCookie(NextResponse.json(playerView(same, session)), same.id);
    }
    const player = await insertCarePlayer(session.id, nick.nickname);
    await touchCareSession(session.id);
    return withPlayerCookie(NextResponse.json(playerView(player, session)), player.id);
  } catch (e) {
    return careError(e, "care join failed");
  }
}
