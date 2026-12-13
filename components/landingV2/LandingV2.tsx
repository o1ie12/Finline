"use client";

import Link from "next/link";
import { useEffect } from "react";
import FontLink from "@/components/FontLink";
import { logLandingEvent } from "@/lib/landingEvents";
import { MotionProvider, useMotion } from "./motion/MotionProvider";
import { ProgressBar } from "./motion/ProgressBar";
import { Cursor } from "./motion/Cursor";
import { HeroWalk } from "./sections/HeroWalk";
import { TaxedFigure } from "./sections/TaxedFigure";
import { ClimbingOffer } from "./sections/ClimbingOffer";
import { Playtests } from "./sections/Playtests";
import { GameRing } from "./sections/GameRing";
import { Groups } from "./sections/Groups";
import { Teachers } from "./sections/Teachers";
import { Voices } from "./sections/Voices";
import { Partners } from "./sections/Partners";
import { BoardingCard } from "./sections/BoardingCard";
import { NOTO_VARIABLE_HREF } from "./fonts";
import "./tokens.css";
import s from "./landingV2.module.css";

function Header() {
  const motion = useMotion();
  return (
    <header className={s.top}>
      <a className={s.mark} href="#hero" onClick={(e) => (e.preventDefault(), motion.goTo("hero"))}>
        <i aria-hidden="true" />
        錢途
      </a>
      <a className={s.topBtn} href="#card" onClick={(e) => (e.preventDefault(), motion.goTo("card"))}>
        登入
      </a>
    </header>
  );
}

function Footer() {
  return (
    <footer className={s.foot}>
      <span>學生永遠免費。所有情境都是教學用，不是投資或理財建議。</span>
      <nav aria-label="頁尾">
        <Link href="/teachers">給老師</Link> · <Link href="/about">關於</Link> · <Link href="/privacy">隱私權</Link> ·{" "}
        <Link href="/terms">服務條款</Link>
      </nav>
    </footer>
  );
}

/**
 * Landing v2, the motion landing (spec 2026-12-13), behind NEXT_PUBLIC_LANDING_V2.
 * Sections mount in page order so their pins are created top to bottom.
 * `voices` is decided on the server (SHOW_PLACEHOLDER_VOICES): when off, the
 * section is not rendered at all.
 */
export function LandingV2({ googleOn, voices, fontClass }: { googleOn: boolean; voices: boolean; fontClass: string }) {
  useEffect(() => {
    logLandingEvent("landing_v2_view", { small: window.innerWidth < 760 });
  }, []);
  return (
    <div className={`landingV2 ${fontClass} ${s.root}`}>
      <FontLink href={NOTO_VARIABLE_HREF} />
      <MotionProvider>
        <ProgressBar />
        <Cursor />
        <Header />
        <HeroWalk />
        <TaxedFigure />
        <ClimbingOffer />
        <Playtests />
        <GameRing />
        <Groups />
        <Teachers />
        {voices ? <Voices /> : null}
        <Partners />
        <BoardingCard googleOn={googleOn} />
        <Footer />
      </MotionProvider>
    </div>
  );
}
