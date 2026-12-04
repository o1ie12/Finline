"use client";

/**
 * Big color swatches for the character: one radio group per part, 44 px
 * targets, the chosen one ringed. Colors are the avatar palette's (lib/avatar.ts).
 */
import { useId } from "react";
import s from "./swatches.module.css";

export function Swatches<Id extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: Id; label: string; hex: string }[];
  value: Id;
  onChange: (id: Id) => void;
}) {
  const name = useId();
  return (
    <fieldset className={s.group}>
      <legend className={s.legend}>{label}</legend>
      <div className={s.row}>
        {options.map((o) => (
          <label key={o.id} className={s.swatch} title={o.label}>
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={o.id}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
              aria-label={o.label}
            />
            <span className={s.dot} style={{ background: o.hex }} aria-hidden />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
