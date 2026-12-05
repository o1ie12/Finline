import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { createGroup, myGroups } from "@/lib/groups/server";
import { GROUP_COPY, GROUP_LIMITS } from "@/lib/groups/rules";
import { groupsGuard, readBody } from "./_respond";

export const runtime = "nodejs";

/** My groups (GET), or a new group (POST { kind, name }, the name one of the presets). */
export async function GET() {
  return groupsGuard("groups list", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    return NextResponse.json({ groups: await myGroups(student), limits: GROUP_LIMITS });
  });
}

export async function POST(req: Request) {
  const body = await readBody(req);
  if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  return groupsGuard("group create", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const res = await createGroup(student, body.kind, body.name);
    if ("id" in res) return NextResponse.json({ id: res.id });
    if (res.error === "name") return NextResponse.json({ error: "name", message: res.message }, { status: 400 });
    if (res.error === "invalid") return NextResponse.json({ error: "invalid" }, { status: 400 });
    if (res.error === "code_taken") return NextResponse.json({ error: "busy" }, { status: 503 });
    return NextResponse.json({ error: res.error, message: GROUP_COPY[res.error] }, { status: 409 });
  });
}
