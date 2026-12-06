import { NextResponse } from "next/server";
import { requireHost } from "@/lib/classGuard";
import { isKept } from "@/lib/classRooms";
import { isNotConfigured, listOpenClassRoomsForHost } from "@/lib/db";

export const runtime = "nodejs";

/**
 * Phase H: the signed-in host's kept quiz rooms, to open one again on
 * another day. The host token goes only to the account that opened the
 * room, the same account that got it at creation.
 */
export async function GET() {
  try {
    const host = await requireHost();
    if (host instanceof NextResponse) return host;
    const now = new Date();
    const rooms = (await listOpenClassRoomsForHost(host.id, now))
      .filter((r) => (r.kind ?? "quiz") === "quiz" && isKept(r, now))
      .map((r) => ({ room_id: r.id, code: r.code, host_token: r.host_token, line_slug: r.line_slug, status: r.status, keep_until: r.keep_until ?? null }));
    return NextResponse.json({ rooms }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error("class mine failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
