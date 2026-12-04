import { NextResponse } from "next/server";
import { isNotConfigured } from "@/lib/db";

/** The 人生 routes' shared error handling. */
export async function guarded(label: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    console.error(`${label} failed`, e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}

export async function readJson(req: Request): Promise<unknown | typeof BAD_JSON> {
  try {
    return await req.json();
  } catch {
    return BAD_JSON;
  }
}
export const BAD_JSON = Symbol("bad_json");
