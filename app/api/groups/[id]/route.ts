import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { groupAction, groupView, requireGroupMember } from "@/lib/groups/server";
import { groupsGuard, notFound, readBody } from "../_respond";

export const runtime = "nodejs";

/**
 * One group, for its members only (everyone else gets 404). GET: the
 * group's view. POST { action, nickname? }: leave | reroll | optOut |
 * optIn | rotate |
 * remove (owner; by nickname) | archive (owner) | report (a member of a
 * friend group; Phase F3).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return groupsGuard("group get", async () => {
    const m = await requireGroupMember(await getCurrentStudent(), id);
    if (!m) return notFound();
    return NextResponse.json({ group: groupView(m) });
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  return groupsGuard("group action", async () => {
    const student = await getCurrentStudent();
    const m = await requireGroupMember(student, id);
    if (!m) return notFound();
    const res = await groupAction(m, body.action, body.nickname);
    if ("error" in res) {
      // 404 means only "no such group for you"; a member who is already gone is a 409.
      const status = res.error === "owner_only" ? 403 : res.error === "busy" || res.error === "unavailable" ? 503 : 409;
      return NextResponse.json({ error: res.error }, { status: res.error === "invalid" ? 400 : status });
    }
    if (res.left) return NextResponse.json({ ok: true });
    const after = await requireGroupMember(student, id);
    return after ? NextResponse.json({ group: groupView(after) }) : NextResponse.json({ ok: true });
  });
}
