import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Access codes at rest (master fix Phase G1). The database keeps a keyed
 * hash of each code (HMAC-SHA256 under ACCESS_CODE_SECRET) and looks a code
 * up by it, so a copy of the table alone does not sign anyone in.
 *
 * ACCESS_CODE_SECRET must never change once codes are hashed under it: a
 * new secret means no code matches and nobody can sign in with one. That
 * is why it is its own variable and not the Supabase key, which may be
 * rotated. Without it in production, hashing is off and codes work as
 * before (plain lookup). Local dev and tests use a fixed local secret.
 *
 * Rollout (docs/archive/redesign/master-fix-phase-g-report.md):
 *   1. set ACCESS_CODE_SECRET, deploy; 2. apply migration-33;
 *   3. scripts/hash-access-codes.ts --apply; 4. ACCESS_CODES_HASHED_ONLY=1,
 *   redeploy; 5. apply migration-34 (drops the plain codes).
 */

const LOCAL_SECRET = "finline-access-code-local-secret-not-for-production";

/** The hashing key, or null when hashing is off (production without the variable). */
export function accessCodeSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const s = env.ACCESS_CODE_SECRET?.trim();
  if (s && s.length >= 32) return s;
  if (s) console.error("ACCESS_CODE_SECRET is shorter than 32 characters; access codes are not hashed");
  return env.NODE_ENV === "production" ? null : LOCAL_SECRET;
}

/** The stored form of a normalized code, or null when hashing is off. */
export function hashAccessCode(code: string, secret: string | null = accessCodeSecret()): string | null {
  return secret ? createHmac("sha256", secret).update(`access-code|${code}`).digest("hex") : null;
}

/**
 * Step 4 of the rollout: new and changed codes are stored as a hash only.
 * Honoured only when hashing is on, so a missing secret never leaves a code
 * stored in no form at all.
 */
export function hashedOnly(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ACCESS_CODES_HASHED_ONLY === "1" && accessCodeSecret(env) !== null;
}

// --- the signed-in-by-id cookie (fs_uid) -----------------------------------------------

/**
 * A Google sign-in keeps the student's id in fs_uid. It is now signed and
 * carries the student's session_epoch, which 「換一組代碼」 moves on, so the
 * change ends every other session (G2). Format: v1.<uuid>.<epoch>.<sig>.
 *
 * A bare id (every fs_uid set before Phase G) is still accepted while the
 * student's epoch is 0, so nobody is signed out by this release; once they
 * change their code it no longer is.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uidSig(uid: string, epoch: number, secret: string): string {
  return createHmac("sha256", secret).update(`session|${uid}|${epoch}`).digest("base64url").slice(0, 32);
}

export function signUidCookie(uid: string, epoch: number, secret: string | null = accessCodeSecret()): string {
  return secret ? `v1.${uid}.${epoch}.${uidSig(uid, epoch, secret)}` : uid;
}

export type UidCookie = { uid: string; epoch: number | null };

/** The cookie's id and epoch (null for a bare id from before Phase G), or null when forged or malformed. */
export function readUidCookie(value: string | null | undefined, secret: string | null = accessCodeSecret()): UidCookie | null {
  if (!value) return null;
  if (UUID.test(value)) return { uid: value, epoch: null };
  const m = /^v1\.([0-9a-f-]{36})\.(\d{1,9})\.([A-Za-z0-9_-]{32})$/i.exec(value);
  if (!m || !secret || !UUID.test(m[1])) return null;
  const epoch = Number(m[2]);
  const want = Buffer.from(uidSig(m[1], epoch, secret));
  const got = Buffer.from(m[3]);
  return want.length === got.length && timingSafeEqual(want, got) ? { uid: m[1], epoch } : null;
}

/** Whether a read cookie still signs this student in. */
export function uidCookieValid(cookie: UidCookie, student: { id: string; session_epoch?: number | null }): boolean {
  const epoch = student.session_epoch ?? 0;
  if (cookie.uid !== student.id) return false;
  return cookie.epoch === null ? epoch === 0 : cookie.epoch === epoch;
}
