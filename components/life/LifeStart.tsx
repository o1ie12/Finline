"use client";

/**
 * 人生 first run: make the character, pick a nickname, say which kind of
 * school. Nothing else is asked. Then straight into the first month
 * (first ten minutes, Phase 1): a guest plays it as a guest
 * (POST /api/life/guest), and a new account carries a guest's life over
 * (GET /api/life/guest/claim, on the first signed-in load of /life).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GUEST_PENDING } from "@/components/player/GuestSync";
import { AvatarSchema, CHARACTERS, validateName, type Avatar } from "@/lib/avatar";
import { CharacterPicker, withCharacter } from "./CharacterPicker";
import { LifeCharacter } from "./LifeCharacter";
import { TapButton } from "./ui/TapButton";
import { ArrowRightIcon, ShuffleIcon } from "./ui/icons";
import { lifeStartDone, startFrom } from "@/lib/firstRun";
import { COURSES_HOME_HREF } from "@/lib/home";
import s from "./home.module.css";
import p from "./startSplit.module.css";
import { LifePreview } from "@/components/landing/LifePreview";
import { TABS_V2 } from "@/lib/flags";

/** A guest's character and school from before the guest life (they played a station first); still carried over. */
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
  guest = false,
  from = null,
}: {
  initial: Avatar;
  hasCharacter: boolean;
  depts: string[];
  firstHref: string;
  /** A visitor without an account: the life starts as a guest's. */
  guest?: boolean;
  /** ?from= on this page (user-flow C2): only feeds life_start_done. */
  from?: string | null;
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
    if (guest) {
      await startGuest(a, school);
      return;
    }
    await save(a, school);
  }

  async function startGuest(avatar: Avatar, school: School) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/life/guest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ start: { avatar, school } }) });
      if (res.status === 409) {
        // Signed in in another tab: the account's own start takes over.
        router.refresh();
        return;
      }
      if (!res.ok) {
        setError("沒有開始成功，再試一次。");
        return;
      }
      lifeStartDone(startFrom(from));
      router.replace(firstHref);
    } catch {
      setError("連不上，檢查網路再試一次。");
    } finally {
      setBusy(false);
    }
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
      lifeStartDone(startFrom(from));
      router.replace(firstHref);
      return true;
    } catch {
      setError("連不上，檢查網路再試一次。");
      return false;
    } finally {
      setBusy(false);
    }
  }

  // After sign-up, from before the guest life: the guest's station result, character and school carry over.
  useEffect(() => {
    if (guest || carried.current) return;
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

  // 我想先上課 (user-flow C1): a student's home becomes 課程, then the course board; a guest goes to the catalogue.
  const [leaving, setLeaving] = useState(false);
  async function coursesFirst() {
    setLeaving(true);
    try {
      await fetch("/api/account/home", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ home: "courses" }) });
    } catch {
      // the board opens anyway; the choice can be made in 設定
    }
    router.push(COURSES_HOME_HREF);
  }
  const coursesLink = guest ? (
    <Link href="/lines" className={s.link}>
      我想先上課
    </Link>
  ) : (
    <button type="button" className={s.link} disabled={leaving} onClick={coursesFirst}>
      我想先上課
    </button>
  );

  if (carrying) {
    return (
      <div className={s.body}>
        <h1 className={s.stepTitle}>接著你剛剛的人生</h1>
        <p className={s.lead}>把角色和剛剛玩的那一站存進帳號…</p>
        {error ? <p className={s.error}>{error}</p> : null}
      </div>
    );
  }

  // 2026-12-13: with the tabs on, the first run opens on the game's own picture
  // (the room, the bank notice, the pay slip) with the character being picked in it.
  const withPreview = (body: React.ReactNode) =>
    TABS_V2 ? (
      <div className={p.split}>
        <div className={p.form}>{body}</div>
        <div className={p.preview}>
          <LifePreview avatar={a} compact />
        </div>
      </div>
    ) : (
      body
    );

  if (step === 1) {
    return withPreview(
      <div className={s.body}>
        <h1 className={s.stepTitle}>這是你</h1>
        {TABS_V2 ? null : (
          <div className={s.stage}>
            <LifeCharacter avatar={a} mood="calm" size={132} title={`${a.name}的角色`} />
          </div>
        )}
        <CharacterPicker value={a} onChange={setA} />
        <TapButton small icon={ShuffleIcon} onClick={() => setA(withCharacter(a, randomOf(CHARACTERS).id))}>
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
        {coursesLink}
      </div>,
    );
  }

  return withPreview(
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
      {guest ? <p className={s.muted}>不用註冊就能先過兩個月。想存下來，再建帳號。</p> : null}
      <TapButton block onClick={() => setStep(1)}>
        回上一步
      </TapButton>
    </div>,
  );
}
