import { NextResponse } from "next/server";
import { GroupsUnavailableError } from "@/lib/groups/server";
import { isNotConfigured } from "@/lib/db";

/** 404 for anything a student may not see: the same answer as a group that does not exist. */
export const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

export async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = (await req.json()) as unknown;
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Run a group route; groups not set up yet (migration-31) read as 404, never as an error page. */
export async function groupsGuard(label: string, run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof GroupsUnavailableError) return notFound();
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error(`${label} failed`, e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
