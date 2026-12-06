import { NextResponse } from "next/server";
import { ANON_COOKIE, ANON_MAX_AGE, VARIANT_COOKIE, cookieOptions, readAnon, readVariant } from "@/lib/anon";
import { insertProductEvent } from "@/lib/db";
import { SERVER_EVENTS, cleanEvent } from "@/lib/events";
import { EVENTS_PER_ANON, hit } from "@/lib/rateLimit";
import { getCurrentStudent } from "@/lib/session";

export const runtime = "nodejs";

/**
 * Product events from the browser (user-flow spec A3). Body: { name, props? }.
 * The anon id, the variant and the student come from the request's cookies
 * and session, never from the body. Always 204: the page never waits on or
 * reacts to the log. An unknown event, a server-only event or a visitor over
 * 120 events in 10 minutes is dropped.
 */
export async function POST(req: Request) {
  const none = new NextResponse(null, { status: 204 });
  let body: { name?: unknown; props?: unknown } | null = null;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return none;
  }
  const ev = cleanEvent(body?.name, body?.props);
  if (!ev || SERVER_EVENTS.includes(ev.name)) return none;
  const jar = req.headers.get("cookie") ?? "";
  const cookie = (n: string) => new RegExp(`(?:^|;\\s*)${n}=([^;]+)`).exec(jar)?.[1];
  let anon = readAnon(cookie(ANON_COOKIE));
  const fresh = !anon;
  anon = anon ?? crypto.randomUUID();
  try {
    if ((await hit(EVENTS_PER_ANON, anon)) > EVENTS_PER_ANON.max) return none;
    const student = await getCurrentStudent().catch(() => null);
    await insertProductEvent({ anon_id: anon, student_id: student?.id ?? null, name: ev.name, props: ev.props, variant: readVariant(cookie(VARIANT_COOKIE)) });
  } catch (e) {
    console.error("[events] write failed", e);
  }
  // A visitor who came in by a page the proxy does not cover gets their id here.
  if (fresh) none.cookies.set(ANON_COOKIE, anon, cookieOptions(ANON_MAX_AGE, process.env.NODE_ENV === "production"));
  return none;
}
