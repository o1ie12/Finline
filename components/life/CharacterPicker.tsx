"use client";

/**
 * Pick one of the four people: two boys, two girls (lib/avatar.ts
 * CHARACTERS). A radio group per side, each option a small portrait with its
 * label; targets are well over 44 px.
 */
import { useId } from "react";
import { CHARACTERS, type Avatar, type CharacterId } from "@/lib/avatar";
import { CHARACTER_HAIR, characterOf } from "@/lib/lifeCharacter";
import { LifeCharacter } from "./LifeCharacter";
import s from "./characterPicker.module.css";

const GROUPS = [
  { id: "boy", label: "男生" },
  { id: "girl", label: "女生" },
] as const;

/** The avatar with `who` chosen; the hair style follows so the older drawn avatar stays close. */
export function withCharacter(a: Avatar, who: CharacterId): Avatar {
  return { ...a, character: who, hair: CHARACTER_HAIR[who] };
}

export function CharacterPicker({ value, onChange }: { value: Avatar; onChange: (a: Avatar) => void }) {
  const name = useId();
  const current = characterOf(value);
  return (
    <div className={s.groups}>
      {GROUPS.map((g) => (
        <fieldset key={g.id} className={s.group}>
          <legend className={s.legend}>{g.label}</legend>
          <div className={s.row}>
            {CHARACTERS.filter((c) => c.group === g.id).map((c) => (
              <label key={c.id} className={s.option} data-picked={current === c.id ? "1" : undefined}>
                <input
                  type="radio"
                  className="sr-only"
                  name={name}
                  value={c.id}
                  checked={current === c.id}
                  onChange={() => onChange(withCharacter(value, c.id))}
                />
                <LifeCharacter avatar={{ ...value, character: c.id }} mood="calm" size={48} />
                <span className={s.label}>{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
