"use client";

/**
 * 人生 first run (Phase 2): make the character, pick a nickname, say which
 * kind of school. Nothing else is asked. Then straight into the first
 * chapter: no tutorial screens.
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GUEST_PENDING } from "@/components/player/GuestSync";
import { ACCESSORIES, AvatarSchema, HAIR_COLORS, OUTFIT_COLORS, SKIN_TONES, validateName, type Avatar } from "@/lib/avatar";
import { isShortHair } from "@/lib/lifeCharacter";
import { LifeCharacter } from "./LifeCharacter";
import { Swatches } from "./Swatches";
import { TapButton } from "./ui/TapButton";
import { ArrowRightIcon, ShuffleIcon } from "./ui/icons";
import s from "./home.module.css";

/** A guest's character and school, kept until they sign up (Phase 4). */
export const LIFE_GUEST = "finline:life:guest";

type School = { track: "general" | "vocational"; dept: string | null };

function readGuest(): { avatar: Avatar; school: School } | null {
  try {
    const raw = window.localStorage.getItem(LIFE_GUEST);
    if (!raw) return null;
    const d = JSON.parse(raw) as { avatar?: unknown; school?: School };
    const avatar = AvatarSchema.safeParse(d.avatar);
    if (!avatar.success || !d.school || (d.school.track !== "general" && d.school.track !== "vocational")) return null;
    return { avatar: avatar.data, school: { track: d.school.track, dept: typeof d.school.dept === "string" ? d.school.dept : null } };
  } catch {
    return null;
  }
}

function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function LifeStart({
  initial,
  hasCharacter,
  depts,
  firstHref,
  guestStationHref,
}: {
  initial: Avatar;
  hasCharacter: boolean;
  depts: string[];
  firstHref: string;
  /** Set for a visitor without an account: finishing goes to the first chapter's station. */
  guestStationHref?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [a, setA] = useState<Avatar>(initial);
  const [track, setTrack] = useState<"general" | "vocational" | null>(null);
  const [dept, setDept] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);
  const nameCheck = validateName(a.name);
  const carried = useRef(false);

  async function finish() {
    if (!track) return;
    const school: School = { track, dept: track === "vocational" && dept ? dept : null };
    if (guestStationHref) {
      try {
        window.localStorage.setItem(LIFE_GUEST, JSON.stringify({ avatar: a, school }));
      } catch {
        /* private mode: the life starts fresh after sign-up */
      }
      router.push(guestStationHref);
      return;
    }
    await save(a, school);
  }

  async function save(avatar: Avatar, school: School): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const av = await fetch("/api/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar }),
      });
      if (!av.ok) {
        const d = await av.json().catch(() => ({}));
        setError(d.message ?? "角色沒有存到，再試一次。");
        setStep(1);
        return false;
      }
      const res = await fetch("/api/life/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: { type: "onboard", school } }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        if (d.error === "already_onboarded") {
          router.replace("/life");
          return true;
        }
        setError("沒有存到，再試一次。");
        return false;
      }
      router.replace(firstHref);
      return true;
    } catch {
      setError("連不上，檢查網路再試一次。");
      return false;
    } finally {
      setBusy(false);
    }
  }

  // After sign-up: the guest's station result, character and school carry over, then on to the chapter.
  useEffect(() => {
    if (guestStationHref || carried.current) return;
    const g = readGuest();
    if (!g) return;
    carried.current = true;
    void (async () => {
      setCarrying(true);
      try {
        const pending = window.localStorage.getItem(GUEST_PENDING);
        if (pending) {
          const r = await fetch("/api/task", { method: "POST", headers: { "content-type": "application/json" }, body: pending });
          if (r.status < 500) window.localStorage.removeItem(GUEST_PENDING);
        }
      } catch {
        /* the station can be played again */
      }
      const ok = await save(g.avatar, g.school);
      if (ok) window.localStorage.removeItem(LIFE_GUEST);
      else setCarrying(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (carrying) {
    return (
      <div className={s.body}>
        <h1 className={s.stepTitle}>接著你剛剛的人生</h1>
        <p className={s.lead}>把角色和剛剛玩的那一站存進帳號…</p>
        {error ? <p className={s.error}>{error}</p> : null}
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className={s.body}>
        <h1 className={s.stepTitle}>這是你</h1>
        <div className={s.stage}>
          <LifeCharacter avatar={a} mood="calm" size={132} title={`${a.name}的角色`} />
        </div>
        <div className={s.pair} role="group" aria-label="角色">
          <TapButton small className={s.pick} aria-pressed={isShortHair(a.hair)} onClick={() => setA({ ...a, hair: "short", accessory: "none" })}>
            男生
          </TapButton>
          <TapButton small className={s.pick} aria-pressed={!isShortHair(a.hair)} onClick={() => setA({ ...a, hair: "bun", accessory: "earrings" })}>
            女生
          </TapButton>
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
      {guestStationHref ? <p className={s.muted}>不用註冊就能玩第一章。玩完再存進帳號。</p> : null}
      <TapButton block onClick={() => setStep(1)}>
        回上一步
      </TapButton>
    </div>
  );
}
