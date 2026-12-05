"use client";

/**
 * One money fact on the 人生 home: an icon, a label, a value. With `onOpen`
 * the chip is a button that opens the fact's sheet. With `tile` it grows into
 * a dashboard tile on a desktop (ui.module.css); a phone shows the chip.
 */
import type { ReactNode } from "react";
import type { Icon } from "./icons";
import s from "./ui.module.css";

export function StatChip({
  icon: IconC,
  label,
  value,
  onOpen,
  className,
  tile = false,
}: {
  icon: Icon;
  label: string;
  value: ReactNode;
  onOpen?: () => void;
  className?: string;
  tile?: boolean;
}) {
  const cls = `${s.chip} ${tile ? s.tile : ""} ${className ?? ""}`;
  const inner = (
    <>
      <span className={s.chipIcon} aria-hidden>
        <IconC size={20} weight="duotone" />
      </span>
      <span className={s.chipText}>
        <span className={s.chipLabel}>{label}</span>
        <span className={s.chipValue}>{value}</span>
      </span>
    </>
  );
  return onOpen ? (
    <button type="button" className={cls} onClick={onOpen}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}
