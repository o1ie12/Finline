import { NextResponse, type NextRequest } from "next/server";
import { ANON_COOKIE, ANON_MAX_AGE, VARIANT_COOKIE, VARIANT_MAX_AGE, cookieOptions, pickVariant, readAnon, readVariant } from "@/lib/anon";
import { LANDING_SPLIT, LANDING_V2 } from "@/lib/flags";

/**
 * User-flow spec, Phase A2 (Next 16's proxy, the old middleware). Only sets
 * two cookies when they are missing, on the pages a stranger comes in by:
 * fs_anon (the anonymous id for product events) everywhere matched, and fs_v
 * (the landing test's button) on the landing only, while LANDING_SPLIT is on
 * and the visitor is not signed in. No auth, no redirects.
 *
 * A new cookie is also put on the request, so the page rendered for this
 * very request already reads it (no flash of the other button).
 */
export function proxy(req: NextRequest) {
  const production = process.env.NODE_ENV === "production";
  const set: { name: string; value: string; maxAge: number }[] = [];
  if (!readAnon(req.cookies.get(ANON_COOKIE)?.value)) set.push({ name: ANON_COOKIE, value: crypto.randomUUID(), maxAge: ANON_MAX_AGE });
  if (LANDING_SPLIT && !LANDING_V2 && req.nextUrl.pathname === "/" && !req.cookies.has("fs_signed_in")) {
    const wanted = readVariant(req.nextUrl.searchParams.get("v"));
    const have = readVariant(req.cookies.get(VARIANT_COOKIE)?.value);
    const v = wanted ?? have ?? pickVariant(crypto.getRandomValues(new Uint8Array(1))[0]);
    if (v !== have) set.push({ name: VARIANT_COOKIE, value: v, maxAge: VARIANT_MAX_AGE });
  }
  if (!set.length) return NextResponse.next();
  for (const c of set) req.cookies.set(c.name, c.value);
  const res = NextResponse.next({ request: { headers: req.headers } });
  for (const c of set) res.cookies.set(c.name, c.value, cookieOptions(c.maxAge, production));
  return res;
}

export const config = {
  matcher: ["/", "/try/:path*", "/life/start", "/signup"],
};
