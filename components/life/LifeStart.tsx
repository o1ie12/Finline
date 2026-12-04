"use client";

/**
 * 人生 first run (Phase 2): make the character, pick a nickname, say which
 * kind of school. Nothing else is asked. Then straight into the first
 * chapter: no tutorial screens.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACCESSORIES, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, validateName, type Avatar } from "@/lib/avatar";
import { LifeCharacter } from "./LifeCharacter";
import { Swatches } from "./Swatches";
import { TapButton } from "./ui/TapButton";
import { ArrowRightIcon, ShuffleIcon } from "./ui/icons";
import s from "./home.module.css";

function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function LifeStart({ initial, hasCharacter, depts, firstHref }: { initial: Avatar; hasCharacter: boolean; depts: string[]; firstHref: string }) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [a, setA] = useState<Avatar>(initial);
  const [track, setTrack] = useState<"general" | "vocational" | null>(null);
  const [dept, setDept] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameCheck = validateName(a.name);

  async function finish() {
    if (!track) return;
    setBusy(true);
    setError(null);
    try {
      const av = await fetch("/api/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: a }),
      });
      if (!av.ok) {
        const d = await av.json().catch(() => ({}));
        setError(d.message ?? "角色沒有存到，再試一次。");
        setStep(1);
        return;
      }
      const res = await fetch("/api/life/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: { type: "onboard", school: { track, dept: track === "vocational" && dept ? dept : null } } }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        if (d.error === "already_onboarded") return router.replace("/life");
        setError("沒有存到，再試一次。");
        return;
      }
      router.replace(firstHref);
    } catch {
      setError("連不上，檢查網路再試一次。");
    } finally {
      setBusy(false);
    }
  }

  if (step === 1) {
    return (
      <div className={s.body}>
        <h1 className={s.stepTitle}>這是你</h1>
        <div className={s.stage}>
          <LifeCharacter avatar={a} mood="calm" size={132} title={`${a.name}的角色`} />
        </div>
        <Swatches label="膚色" options={SKIN_TONES} value={a.skin} onChange={(skin) => setA({ ...a, skin })} />
        <Swatches label="髮色" options={HAIR_COLORS} value={a.hairColor} onChange={(hairColor) => setA({ ...a, hairColor })} />
        <Swatches label="上衣" options={OUTFIT_COLORS} value={a.outfitColor} onChange={(outfitColor) => setA({ ...a, outfitColor })} />
        <div className={s.pair}>
          {ACCESSORIES.map((o) => (
            <TapButton key={o.id} small className={s.pick} aria-pressed={a.accessory === o.id} onClick={() => setA({ ...a, accessory: o.id })}>
              {o.label}
            </TapButton>
          ))}
        </div>
        <TapButton
          small
          icon={ShuffleIcon}
          onClick={() =>
            setA({ ...a, skin: randomOf(SKIN_TONES).id, hairColor: randomOf(HAIR_COLORS).id, outfitColor: randomOf(OUTFIT_COLORS).id, accessory: randomOf(ACCESSORIES).id })
          }
        >
          隨機
        </TapButton>
        <label className={s.field}>
          <span>暱稱</span>
          <input className={s.input} value={a.name} maxLength={16} autoComplete="off" onChange={(e) => setA({ ...a, name: e.target.value })} aria-invalid={!nameCheck.ok} aria-describedby="name-hint" />
        </label>
        <p id="name-hint" className={nameCheck.ok ? s.muted : s.error} role={nameCheck.ok ? undefined : "alert"}>
          {nameCheck.ok ? "其他人在班級裡看得到這個名字。不要用真名也可以。" : nameCheck.reason}
        </p>
        {error ? <p className={s.error}>{error}</p> : null}
        <TapButton tone="go" block icon={ArrowRightIcon} disabled={!nameCheck.ok} onClick={() => setStep(2)}>
          下一步
        </TapButton>
        {hasCharacter ? (
          <TapButton block onClick={() => setStep(2)}>
            用原本的角色
          </TapButton>
        ) : null}
      </div>
    );
  }

  return (
    <div className={s.body}>
      <h1 className={s.stepTitle}>你念哪一種學校？</h1>
      <p className={s.lead}>高二，九月。這會決定故事裡的一些細節，以後的工作選擇也會不一樣。</p>
      <div className={s.pair}>
        <TapButton className={s.pick} aria-pressed={track === "general"} onClick={() => setTrack("general")}>
          普通高中
        </TapButton>
        <TapButton className={s.pick} aria-pressed={track === "vocational"} onClick={() => setTrack("vocational")}>
          高職
        </TapButton>
      </div>
      {track === "vocational" ? (
        <label className={s.field}>
          <span>哪一科？（可以不選）</span>
          <select className={s.select} value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">不選</option>
            {depts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {error ? <p className={s.error}>{error}</p> : null}
      <TapButton tone="go" block icon={ArrowRightIcon} disabled={!track || busy} onClick={finish}>
        開始
      </TapButton>
      <TapButton block onClick={() => setStep(1)}>
        回上一步
      </TapButton>
    </div>
  );
}
