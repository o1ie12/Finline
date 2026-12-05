"use client";

/**
 * Money that counts to its new value when it changes (300 ms), colored for a
 * moment by direction. Screen readers get the final value once. Reduced
 * motion: the new value, at once.
 */
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import s from "./ui.module.css";

export function formatMoney(n: number, opts: { sign?: boolean; unit?: boolean } = {}): string {
  const abs = Math.abs(Math.round(n)).toLocaleString("en-US");
  const sign = n < 0 ? "−" : opts.sign && n > 0 ? "+" : "";
  return `${sign}${opts.unit === false ? "" : "NT$ "}${abs}`;
}

export function NumberTicker({
  value,
  sign = false,
  unit = true,
  className,
  durationMs = 300,
}: {
  value: number;
  sign?: boolean;
  unit?: boolean;
  className?: string;
  durationMs?: number;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || reduce) return;
    const towards = value > start ? "up" : "down";
    const controls = animate(start, value, {
      duration: durationMs / 1000,
      ease: "easeOut",
      onUpdate: (v) => {
        setDir(towards);
        setShown(Math.round(v));
      },
      onComplete: () => window.setTimeout(() => setDir(null), 400),
    });
    return () => controls.stop();
  }, [value, reduce, durationMs]);

  return (
    <span className={`${s.ticker} ${className ?? ""}`} data-dir={dir ?? undefined}>
      <span aria-hidden>{formatMoney(reduce ? value : shown, { sign, unit })}</span>
      <span className="sr-only">{formatMoney(value, { sign, unit })}</span>
    </span>
  );
}
