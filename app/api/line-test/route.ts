import { NextResponse } from "next/server";
import { isNotConfigured } from "@/lib/db";
import { getCurrentStudent } from "@/lib/session";
import { submitLineTest } from "@/lib/lineTest";

export const runtime = "nodejs";

/**
 * A course's pre or post test. Scored on the server; the answers come back
 * only after a post (D4, master fix Phase D; lib/lineTest.ts).
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  try {
    const student = await getCurrentStudent();
    const reply = await submitLineTest(student, body);
    return NextResponse.json(reply.json, { status: reply.status });
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    }
    console.error("line-test post failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
