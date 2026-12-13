/**
 * Money going up or down (docs/brand.md, money colours): never by red or
 * green alone. The number carries a sign, an arrow says the direction, and
 * the colour is ink. Pure, so the sims and the life screens agree.
 */
export type MoneyDirection = "up" | "down" | "flat";

export function moneyDirection(change: number): MoneyDirection {
  if (!Number.isFinite(change) || change === 0) return "flat";
  return change > 0 ? "up" : "down";
}

/** ▲ for a rise, ▼ for a fall, nothing for no change. */
export function directionArrow(change: number): "▲" | "▼" | "" {
  const d = moneyDirection(change);
  return d === "up" ? "▲" : d === "down" ? "▼" : "";
}

/** The sign in front of an amount: + or − (U+2212, the minus that lines up with +), nothing for zero. */
export function directionSign(change: number): "+" | "−" | "" {
  const d = moneyDirection(change);
  return d === "up" ? "+" : d === "down" ? "−" : "";
}

/**
 * The arrow to print in front of a change, or nothing while the rebuild's
 * look is off (the older screens say it with green and red until then).
 */
export function arrowWhen(on: boolean, change: number): string {
  const a = directionArrow(change);
  return on && a ? `${a} ` : "";
}
