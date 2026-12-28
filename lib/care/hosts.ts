/**
 * Who may open a care session (docs/care-pilot.md 6.1): only accounts whose
 * Google email is listed in CARE_HOSTS, comma or space separated. Unset or
 * empty means nobody: the allowlist fails closed. Code-only accounts have no
 * email, so a host signs in with Google once. Server-only by use (the env var
 * has no NEXT_PUBLIC_ prefix), pure so the tests can pass a list.
 */

export function careHostList(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(/[\s,]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)),
  );
}

export function canHostCare(
  student: { google_email: string | null } | null,
  raw: string | undefined = process.env.CARE_HOSTS,
): boolean {
  const email = student?.google_email?.trim().toLowerCase();
  if (!email) return false;
  return careHostList(raw).has(email);
}
