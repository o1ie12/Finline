import { NextResponse } from "next/server";
import { isLineSlug } from "@/lib/lines";
import { getPrePostQuestions, publicQuestions } from "@/lib/prePostQuestions";
import { refuseIfBlocked, roomClosed, wrongCode } from "@/lib/classGuard";
import { ROOM_CODE_LENGTH, isRoomOpen } from "@/lib/classRooms";
import { getClassRoomByCode, joinClassRoom, isNotConfigured, touchClassRoom } from "@/lib/db";
import { normalizeAccessCode } from "@/lib/accessCode";
import { CLASS_PARTICIPANT_COOKIE, accessCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const b = (body ?? {}) as Record<string, unknown>;
  const code = typeof b.code === "string" ? normalizeAccessCode(b.code, ROOM_CODE_LENGTH) : "";
  const displayName = typeof b.display_name === "string" ? b.display_name.trim().slice(0, 40) : "";

  if (!code) return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  if (!displayName) return NextResponse.json({ error: "invalid_name" }, { status: 400 });

  try {
    // spec 12 TCH-5: ten wrong codes in ten minutes, then wait.
    const blocked = await refuseIfBlocked(req);
    if (blocked) return blocked;

    const room = await getClassRoomByCode(code);
    // A 人生賽局 room (kind 'life') has its own join route; its code must
    // never start a quiz here.
    if (!room || (room.kind ?? "quiz") !== "quiz") return wrongCode(req);
    // Ended by the host, or unused for 48 hours.
    if (!isRoomOpen(room, new Date())) return roomClosed();

    const participant = await joinClassRoom(room.id, displayName);
    await touchClassRoom(room.id);
    const res = NextResponse.json({
      participant_id: participant.id,
      room_id: room.id,
      line_slug: room.line_slug,
      status: room.status,
      // Master fix Phase D: the questions without answers; /submit scores them.
      questions: isLineSlug(room.line_slug) ? publicQuestions(getPrePostQuestions(room.line_slug)) : [],
    });
    // Binds this browser to the participant it just created, so /submit can
    // refuse a score posted for anyone else. Short-lived: a class is a
    // session, not an account.
    res.cookies.set(CLASS_PARTICIPANT_COOKIE, participant.id, {
      ...accessCookieOptions(),
      maxAge: 60 * 60 * 6,
    });
    return res;
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    }
    console.error("class join failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
