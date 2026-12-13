"use client";

/**
 * The landing hero's picture of 人生 (2026-12-05, fix/pre-pilot Phase 1):
 * the real pieces of the game, not a drawing of them. The room and the
 * character from the 人生 home, the bank notice the phone shows on payday,
 * and the weekend job's pay slip opening line by line. The slip is
 * partTimeSlip(), the same function the game pays with, so it changes when
 * the payroll does.
 *
 * The character (Rive runtime, wasm and rig) loads only after the page is
 * idle, so the first paint is text and the room's SVG.
 */
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DEFAULT_AVATAR, type Avatar } from "@/lib/avatar";
import { PART_TIME } from "@/lib/lifeGame/prologueCards";
import { partTimeSlip } from "@/lib/lifeGame/story";
import { minimumWage } from "@/lib/payroll/brackets";
import { LifeRoom } from "@/components/life/LifeRoom";
import { Payslip } from "@/components/life/Payslip";
import { LifeShell } from "@/components/life/ui/LifeShell";
import { PhoneNotice } from "@/components/life/ui/PhoneNotice";
import s from "./lifePreview.module.css";

const LifeCharacter = dynamic(() => import("@/components/life/LifeCharacter").then((m) => m.LifeCharacter), { ssr: false });

const PLACE = "家裡，你的房間";

export function LifePreview({
  startHref,
  avatar = DEFAULT_AVATAR,
  compact = false,
}: {
  /** Where the bank notice leads; without it the notice is only a picture. */
  startHref?: string;
  /** Whose character stands in the room (the first-run screen shows the one being picked). */
  avatar?: Avatar;
  /** One column at every width: the first-run screen puts this beside its form. */
  compact?: boolean;
}) {
  const router = useRouter();
  const [showCharacter, setShowCharacter] = useState(false);

  useEffect(() => {
    let idle = 0;
    let timer = 0;
    const show = () => setShowCharacter(true);
    const hasIdle = typeof window.requestIdleCallback === "function";
    const whenIdle = () => {
      if (hasIdle) idle = window.requestIdleCallback(show, { timeout: 2500 });
      else timer = window.setTimeout(show, 600);
    };
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
    return () => {
      window.removeEventListener("load", whenIdle);
      if (hasIdle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <LifeShell className={s.wrap}>
      <figure className={s.stage} data-compact={compact ? "" : undefined}>
        <div className={s.scene}>
          <LifeRoom place={PLACE} month={9} mood="calm" />
          <span className={s.place}>{PLACE}</span>
          <div className={s.character}>{showCharacter ? <LifeCharacter avatar={avatar} mood="calm" size={150} /> : null}</div>
        </div>
        <div className={s.notice}>
          <PhoneNotice app="bank" when="今天" title="薪水入帳" body="週末飲料店這個月的薪水。" onOpen={startHref ? () => router.push(startHref) : undefined} />
        </div>
        <div className={s.slip}>
          <Payslip slip={partTimeSlip(PART_TIME.hoursPerMonth)} employer={PART_TIME.employer} />
        </div>
        <figcaption className={s.caption}>人生第一章的畫面。工時是示意，時薪和扣款照 {minimumWage().year} 年的規定。</figcaption>
      </figure>
    </LifeShell>
  );
}
