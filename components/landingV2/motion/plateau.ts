/**
 * Pure helpers for landing v2's scroll scenes (unit-tested in
 * tests/landingV2.test.ts). No DOM, no GSAP.
 */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (g: number) => g * g * (3 - 2 * g);

/** 0 to 1 with a flat start and end: the camera holds for 56% of a segment. */
export function plateau(f: number): number {
  return smooth(clamp01((f - 0.28) / 0.44));
}

/** Smoothstep on 0..1, for the voices. */
export function ease01(f: number): number {
  return smooth(clamp01(f));
}

/** The hero walk's geometry (spec 6.1). */
export const WALK = { gap: 6.5, z0: -5 } as const;

/** Where object i stands. */
export const objectZ = (i: number) => WALK.z0 - i * WALK.gap;

/** Where the camera stops in front of object i, `d` in front of it. */
export const stopZ = (i: number, d: number) => objectZ(i) + d;

/**
 * The camera's z for hero progress p (0..1) with n objects: an intro from
 * stop0 + intro to stop0, then one plateau per segment, holding at each object.
 */
export function cameraZ(p: number, n: number, d: number, intro = 7): number {
  const stops = Array.from({ length: n }, (_, i) => stopZ(i, d));
  const zStart = stops[0] + intro;
  const u = clamp01(p) * n;
  if (u < 1) return zStart + (stops[0] - zStart) * plateau(Math.min(1, u * 1.4));
  if (u >= n) return stops[n - 1];
  const k = Math.floor(u);
  return stops[k - 1] + (stops[k] - stops[k - 1]) * plateau(u - k);
}

/** The scam offer's step for its pin's progress (spec 6.3). */
export function offerStep(progress: number): number {
  return Math.max(0, Math.min(4, Math.floor(clamp01(progress) * 5.6)));
}

/** One drink a day (spec 6.4, 02): a plain sum, no interest. */
export function cupTotal(price: number, cupsPerWeek: number, toAge: number, fromAge = 16): number {
  return price * cupsPerWeek * 52 * Math.max(0, toAge - fromAge);
}

/** The 0 元 phone (spec 6.4, 03): 36 months of a plan plus the phone. */
export const PHONE_PRICE = 30_000;
export const PHONE_MONTHS = 36;
export function phoneTotal(plan: number, phone = PHONE_PRICE, months = PHONE_MONTHS): number {
  return phone + plan * months;
}

/**
 * The voices (spec 6.8): card i's place for the pin's progress p with n cards.
 * t in [-1,0) arrives, [0,0.55) holds at z 0, [0.55,1.1) passes the camera.
 */
export function voicePlace(p: number, i: number, n: number): { z: number; opacity: number; x: number; y: number; rot: number } {
  const u = clamp01(p) * (n + 0.6) - 0.3;
  const t = u - i;
  const side = i % 2 ? 1 : -1;
  if (t < -1) return { z: -2600, opacity: 0, x: side * 3, y: 0, rot: side * 2 };
  if (t < 0) {
    const g = ease01(t + 1);
    return { z: -2600 + 2600 * g, opacity: g * g, x: side * 3 * (1 - g), y: 0, rot: side * 2 * (1 - g) };
  }
  if (t < 0.55) return { z: 0, opacity: 1, x: 0, y: 0, rot: 0 };
  const g = ease01((t - 0.55) / 0.55);
  // The passing card clears out fast so two quotes never read on top of each other.
  return { z: 900 * g, opacity: Math.pow(1 - g, 3), x: 0, y: -g * 6, rot: 0 };
}

/** The class heat grid's shade for cell k of a 12-column grid (spec 6.7, fixed). */
export function heatLevel(k: number, cols = 12): number {
  const col = k % cols;
  const row = Math.floor(k / cols);
  return clamp01(1.15 - col * 0.085 - (row % 3) * 0.08 + ((k * 37) % 10) / 40);
}

/** Thousands with commas, rounded. */
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
