import { NextResponse } from "next/server";
import { requireHost } from "@/lib/classGuard";
import { CLASS_COPY, keepUntil } from "@/lib/classRooms";
import { isNotConfigured, setClassRoomKeep } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Phase H: 整學期保留這個代碼. Body: { room_id, keep }. The signed-in host
 * keeps one of their own open quiz rooms until the end of the term
 * (KEEP_DAYS), or stops keeping it. A kept room still counts toward the
 * 3-room limit.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { room_id?: unknown; keep?: unknown } | null;
  if (typeof body?.room_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.room_id) || typeof body.keep !== "boolean") {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  try {
    const host = await requireHost();
    if (host instanceof NextResponse) return host;
    const until = body.keep ? keepUntil(new Date()) : null;
    const done = await setClassRoomKeep(body.room_id, host.id, until);
    if (done === "unavailable") return NextResponse.json({ error: "unavailable", message: CLASS_COPY.keepUnavailable }, { status: 503 });
    if (done === "not_found") return NextResponse.json({ error: "room_not_found" }, { status: 404 });
    return NextResponse.json({ ok: true, keep_until: until });
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error("class keep failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
