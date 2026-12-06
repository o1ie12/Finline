import "server-only";
import { cookies } from "next/headers";
import { ANON_COOKIE, VARIANT_COOKIE, readAnon, readVariant } from "@/lib/anon";
import { insertProductEvent } from "@/lib/db";
import { cleanEvent, type EventName, type EventProps } from "@/lib/events";

/**
 * Write one product event from the server (user-flow spec A3): the anon id
 * and the variant come from this request's cookies, the student from the
 * caller (never from a request body). Never throws: the log must not break
 * sign-up or a chapter.
 */
export async function logEvent(name: EventName, props: EventProps = {}, opts: { studentId?: string | null; anonId?: string | null } = {}): Promise<void> {
  try {
    const ev = cleanEvent(name, props);
    if (!ev) return;
    const jar = await cookies().catch(() => null);
    const anon = opts.anonId ?? readAnon(jar?.get(ANON_COOKIE)?.value) ?? crypto.randomUUID();
    const variant = readVariant(jar?.get(VARIANT_COOKIE)?.value);
    await insertProductEvent({ anon_id: anon, student_id: opts.studentId ?? null, name: ev.name, props: ev.props, variant });
  } catch (e) {
    console.error("[events] log failed", e);
  }
}
