/**
 * The anonymous visitor id and the landing test's variant (user-flow spec,
 * Phase A2). Pure: proxy.ts, /api/events and the server pages share it.
 *
 *   fs_anon  a random uuid, 365 days, httpOnly. Not tied to a person; at
 *            sign-up the signup_done event carries it with the new student.
 *   fs_v     "game" or "life", 90 days, assigned 50/50 on the first landing
 *            visit while LANDING_SPLIT is on. ?v=game / ?v=life overrides it.
 */
export const ANON_COOKIE = "fs_anon";
export const VARIANT_COOKIE = "fs_v";
export const ANON_MAX_AGE = 365 * 24 * 60 * 60;
export const VARIANT_MAX_AGE = 90 * 24 * 60 * 60;

export type Variant = "game" | "life";
export const VARIANTS: readonly Variant[] = ["game", "life"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A well-formed anon id, or null (a cookie someone edited is not trusted). */
export function readAnon(v: string | undefined | null): string | null {
  return v && UUID.test(v) ? v.toLowerCase() : null;
}

export function readVariant(v: string | undefined | null): Variant | null {
  return v === "game" || v === "life" ? v : null;
}

/** 50/50 from one random byte (crypto.getRandomValues). */
export function pickVariant(byte: number): Variant {
  return byte < 128 ? "game" : "life";
}

export function cookieOptions(maxAge: number, production: boolean) {
  return { maxAge, path: "/", sameSite: "lax" as const, secure: production, httpOnly: true };
}
