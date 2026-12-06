import { NextResponse } from "next/server";
import { requireHost } from "@/lib/classGuard";
import { isNotConfigured, restartKeptClassRoom } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Phase H: 用同一組代碼再開一輪. Body: { room_id }. Only the host, only a
 * kept room: it goes back to waiting and the last round's answers are
 * cleared, so students join again with the same code.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { room_id?: unknown } | null;
  if (typeof body?.room_id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.room_id)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  try {
    const host = await requireHost();
    if (host instanceof NextResponse) return host;
    const room = await restartKeptClassRoom(body.room_id, host.id);
    if (!room) return NextResponse.json({ error: "room_not_found" }, { status: 404 });
    return NextResponse.json({ status: room.status });
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error("class again failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
