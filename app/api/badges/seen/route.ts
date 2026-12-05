import { NextResponse } from "next/server";
import { isNotConfigured, markBadgeSeen } from "@/lib/db";
import { badgeById } from "@/lib/ledger/rules";
import { getCurrentStudent } from "@/lib/session";

export const runtime = "nodejs";

/**
 * POST { badgeId }: the student opened the 「你拿到徽章」 notice on the 人生
 * home, so it never shows again (not after a reload, not after a reset).
 * Only the student's own row; an unknown id is refused.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { badgeId?: unknown } | null;
  const badgeId = body?.badgeId;
  if (typeof badgeId !== "string" || !badgeById(badgeId)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    await markBadgeSeen(student.id, badgeId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error("badge seen failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
