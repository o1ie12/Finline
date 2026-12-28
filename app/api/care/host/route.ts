import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { careError, careOff, openSession, readJson } from "@/lib/care/server";
import { canHostCare } from "@/lib/care/hosts";

export const runtime = "nodejs";

/** Opens a care session (docs/care-pilot.md 6.1). Needs a signed-in account on CARE_HOSTS; stores no label. */
export async function POST(req: Request) {
  const off = careOff();
  if (off) return off;
  const host = await getCurrentStudent();
  if (!host) return NextResponse.json({ error: "no_session" }, { status: 401 });
  if (!canHostCare(host)) return NextResponse.json({ error: "not_host", message: "這個帳號不能開場次。" }, { status: 403 });
  const b = await readJson(req);
  const audience = b?.audience === "care" ? "care" : b?.audience === "default" ? "default" : null;
  if (!audience || (b?.playlist ?? "first") !== "first") return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const made = await openSession(host.id, audience);
    if (made === "too_many") return NextResponse.json({ error: "too_many", message: "你已經有 3 個場次開著。先結束一個再開新的。" }, { status: 409 });
    return NextResponse.json({ code: made.code, audience: made.audience });
  } catch (e) {
    return careError(e, "care host failed");
  }
}
