import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { currentAddress } from "@/lib/rateLimit";
import { joinGroup } from "@/lib/groups/server";
import { CODE_SHAPE_HELP, GROUP_COPY, NOT_LOGIN_CODE, readJoinCode, readVia } from "@/lib/groups/rules";
import { groupsGuard, readBody } from "../_respond";

export const runtime = "nodejs";

/**
 * Join a group: { code, via }. The code is a 組隊碼; anything shaped like an
 * access code is refused before any lookup and is never counted or logged.
 * Wrong codes count against this address (GROUP_CODE_MISSES_PER_IP).
 */
export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  const code = readJoinCode(body.code);
  if (!code.ok) {
    return NextResponse.json(
      { error: code.reason, message: code.reason === "login_code" ? NOT_LOGIN_CODE : CODE_SHAPE_HELP },
      { status: 400 },
    );
  }
  return groupsGuard("group join", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const res = await joinGroup(student, code.code, readVia(body.via), await currentAddress());
    if (res === "too_many") return NextResponse.json({ error: "too_many", message: GROUP_COPY.too_many }, { status: 429 });
    if (res === "not_found") return NextResponse.json({ error: "not_found", message: GROUP_COPY.not_found }, { status: 404 });
    if (res.outcome === "joined" || res.outcome === "already") return NextResponse.json({ ok: true, id: res.id });
    if (res.outcome === "nickname_taken") return NextResponse.json({ error: "busy" }, { status: 503 });
    if (res.outcome === "archived") return NextResponse.json({ error: "not_found", message: GROUP_COPY.not_found }, { status: 404 });
    return NextResponse.json({ error: res.outcome, message: GROUP_COPY[res.outcome] }, { status: 409 });
  });
}
