"use client";

/**
 * 人生 home (2026-12-06, the owner's 合併版): the character standing in their
 * room is the product. On a desktop the room fills the page and the rest
 * floats around it: the menu with the five skills on the left, 通知 and the
 * money on the right, the age and the birthday line written on the wall, and
 * one bar at the bottom for the next step. On a phone the same parts stack
 * as cards. Every number comes from the server (lib/lifeGame/lifeView.ts); a
 * tap sends a choice id to /api/life/action and the screen shows what comes back.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { firstChoice } from "@/lib/firstRun";
import { track } from "@/lib/track";
import { BadgeShareSheet } from "@/components/groups/BadgeShelf";
import { TABS } from "@/components/ui/TabBar";
import { FullScreenToggle } from "./FullScreen";
import fs from "./fullScreen.module.css";
import { KeepProgress } from "@/components/onboarding/KeepProgress";
import { TABS_V2 } from "@/lib/flags";
import { badgeNoticeTitle, type BadgeCard } from "@/lib/groups/badgeMoment";
import type { Avatar } from "@/lib/avatar";
import { CHAPTERS, type Skill } from "@/lib/lifeGame/chapters";
import type { LifeView, RecentDecision } from "@/lib/lifeGame/lifeView";
import type { StoryAction } from "@/lib/lifeGame/story";
import { BirthdayLine } from "./BirthdayLine";
import { LifeCharacter } from "./LifeCharacter";
import { LifeRoom } from "./LifeRoom";
import { LifeTour, type TourStep } from "./LifeTour";
import { Payslip } from "./Payslip";
import { BottomSheet } from "./ui/BottomSheet";
import { MomentCard } from "./ui/MomentCard";
import { NumberTicker, formatMoney } from "./ui/NumberTicker";
import { PhoneNotice } from "./ui/PhoneNotice";
import { TapButton, TapLink } from "./ui/TapButton";
import { ArrowCounterClockwiseIcon, ArrowRightIcon, CaretDownIcon, CheckIcon, MedalIcon } from "./ui/icons";
import d from "./dash.module.css";
import s from "./home.module.css";

type Moment = null | "payday" | "card" | "summary" | "bridgePath" | "bridgeYear" | "whatIf" | "recap" | "signup" | "offer";

const MOOD_WORD = { calm: "安心", tense: "有點緊", stressed: "很緊" } as const;
/** What the character says, by mood. */
const MOOD_LINE = { calm: "這個月還過得去。", tense: "這個月的錢有點緊…", stressed: "錢快不夠用了…" } as const;

/** Chapter parts per skill: a skill goes up one level per part (story.ts finishPart), so this is its meter. */
const SKILL_PARTS = CHAPTERS.reduce(
  (acc, c) => ({ ...acc, [c.skill]: (acc[c.skill] ?? 0) + c.parts.length }),
  {} as Partial<Record<Skill, number>>,
);

/** What the next step is about, for its card, when it isn't a chapter. */
const STEP_LEAD: Partial<Record<LifeView["main"]["kind"], string>> = {
  payday: "錢進來了，先決定這個月存多少。",
  card: "手機有一則新訊息，等你決定。",
  summary: "看看這個月的錢怎麼了。",
  bridgePath: "畢業了，選一條路。",
  bridgeYear: "新的一年，新的決定。",
  startAdult: "十八到二十二歲過完了，準備出社會。",
  adult: "薪水、帳單、意外，都在這個月裡。",
  signup: "建一個帳號，這兩個月的選擇都會跟著你。",
};

/** What kind of step the main button is, over its sentence (a chapter says its line instead). */
const STEP_KICKER: Partial<Record<LifeView["main"]["kind"], string>> = {
  onboard: "開始",
  payday: "月初",
  card: "新訊息",
  summary: "月底",
  bridgePath: "畢業",
  bridgeYear: "新的一年",
  startAdult: "出社會",
  adult: "這個月",
  signup: "試玩結束",
};

/** Phase E: only what is on screen now; a panel that isn't there yet has no step. */
function tourSteps(v: LifeView, on: { skills: boolean; messages: boolean }): TourStep[] {
  // E3: short; a step whose part is hidden at this width (the route on a desktop) is skipped by LifeTour.
  const all: TourStep[] = [
    { target: null, title: "這是你的人生", body: `${v.timeLabel}，${v.ageYears} 歲。每個月都有錢要安排、有事要決定。` },
    { target: "scene", title: "這是你", body: "錢夠不夠用，看角色的樣子就知道。" },
    { target: "main", title: "下一步在這裡", body: "每一章先問幾題，猜錯沒關係，不算分。玩完再答一次。" },
    { target: "phone", title: "通知", body: "帳單、打工、朋友的訊息，有些要你決定。" },
    { target: "strip", title: "生日站", body: "每過一個生日就多一站，點一站看那年的決定。" },
    { target: "money", title: "你的錢", body: "現金、存款、投資，扣掉負債，就是淨資產。" },
    { target: "skills", title: "五個能力", body: "玩完一段，對應的能力升一級。" },
    { target: "route", title: "章節路線", body: "完成的、開著的，和下一條。" },
  ];
  return all.filter((st) => (st.target === "skills" ? on.skills : st.target === "phone" ? on.messages : true));
}

/** A notice that waits for a choice says so: the month's pay, a message, the year's card. */
function asksChoice(id: string): boolean {
  return id === "pay" || id.startsWith("card:") || id.startsWith("bridge:");
}

/** The period the 通知 and the next step belong to: 這個月, or 大二這一年 in the years after 18. */
function periodLabel(v: LifeView): string {
  if (v.stage !== "bridge") return "這個月";
  return /^大/.test(v.timeLabel) ? `${v.timeLabel}這一年` : "這一年";
}

const ZH = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
/** 18 → 十八, 23 → 二十三 (ages, 10 to 99). */
function zhNumber(n: number): string {
  const tens = Math.floor(n / 10);
  return `${tens === 1 ? "" : ZH[tens]}十${ZH[n % 10]}`;
}

const ERROR_TEXT: Record<string, string> = {
  cannot_afford: "錢不夠付這個選項。",
  chapter_waiting: "有一個章節在等你，先去玩。",
  stale: "畫面舊了，重新整理一次。",
};

export function LifeHome({
  initial,
  avatar,
  employer,
  streak = 0,
  nextMinutes = null,
  trialDropped = false,
  autoStart = false,
  guest = false,
  badges = [],
  greeting = "你好",
  badgeCount = 0,
}: {
  initial: LifeView;
  avatar: Avatar;
  employer: string;
  /** Days in a row with at least one action (Taipei time). */
  streak?: number;
  /** The next chapter part's lesson length, when the next step is one. */
  nextMinutes?: number | null;
  /** D8: this device had a guest life, and the account kept its own. Said once. */
  trialDropped?: boolean;
  /** Just started: open the month's first step at once (first ten minutes, Phase 1). */
  autoStart?: boolean;
  /** A guest's life (lib/lifeGame/guest.ts): played through /api/life/guest, no streak, no 徽章. */
  guest?: boolean;
  /** 徽章 whose 「你拿到徽章」 notice is not opened yet (lib/ledger/server badgeNotices). */
  badges?: BadgeCard[];
  /** 早安 / 午安 / 晚安 by Taipei time, read on the server for this visit. */
  greeting?: string;
  /** 徽章 earned, for the stats on the wall (opens the shelf in 組隊). */
  badgeCount?: number;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [moment, setMoment] = useState<Moment>(
    autoStart && initial.main.kind === "payday" ? "payday" : initial.main.kind === "signup" ? "signup" : initial.recap ? "recap" : null,
  );
  const [tour, setTour] = useState(false);
  // C4: 要看一下畫面怎麼看嗎？, once, after the first month's summary closes (story.tourOffered).
  const [offerAnswered, setOfferAnswered] = useState(false);
  function answerTourOffer(yes: boolean) {
    setOfferAnswered(true);
    if (yes) setTour(true);
    void fetch(guest ? "/api/life/guest" : "/api/life/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: { type: "tourOffer" } }),
    }).catch(() => undefined);
  }
  // D8: shown on this visit only; the address loses ?trial so a reload doesn't say it again.
  const [trialNote] = useState(trialDropped);
  // A guest reached 建一個帳號 (user-flow A3): logged once a visit.
  const walled = useRef(false);
  useEffect(() => {
    if (!guest || moment !== "signup" || walled.current) return;
    walled.current = true;
    track("guest_wall");
  }, [guest, moment]);
  useEffect(() => {
    if (trialDropped) router.replace("/life");
  }, [trialDropped, router]);
  // The sidebar's 使用說明 opens this tour on /life (TabBar sends the event).
  useEffect(() => {
    const open = () => setTour(true);
    window.addEventListener("life:tour", open);
    return () => window.removeEventListener("life:tour", open);
  }, []);
  // 徽章 notices: shown on the phone until opened; opening one marks it seen for good.
  const [notices, setNotices] = useState(badges);
  const opened = useRef(new Set<string>());
  const [sharing, setSharing] = useState<BadgeCard | null>(null);
  function openBadge(b: BadgeCard) {
    opened.current.add(b.id);
    setNotices((list) => list.filter((x) => x.id !== b.id));
    setSharing(b);
    void fetch("/api/badges/seen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ badgeId: b.id }), keepalive: true }).catch(() => undefined);
  }
  const [credit, setCredit] = useState(false);
  /** The current chapter's parts, opened from the next step's kicker. */
  const [partsOpen, setPartsOpen] = useState(false);
  // Desktop: the character stands just above the next-step bar, however tall the bar is.
  const homeRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = nextRef.current;
    const home = homeRef.current;
    if (!bar || !home || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => home.style.setProperty("--bar-h", `${Math.round(bar.getBoundingClientRect().height)}px`));
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);
  // Esc closes the parts list.
  useEffect(() => {
    if (!partsOpen) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPartsOpen(false);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [partsOpen]);
  /** Phase E: what was just saved, shown while it moves from 現金 to 存款. */
  const [moved, setMoved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: StoryAction, next?: (view: LifeView) => Moment) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(guest ? "/api/life/guest" : "/api/life/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(ERROR_TEXT[data.error] ?? "沒有存到，再試一次。");
        if (data.error === "stale" || data.error === "chapter_waiting" || data.error === "no_guest_life" || data.error === "signed_in") router.refresh();
        if (data.error === "guest_limit") setMoment("signup");
        return;
      }
      const view = data as LifeView;
      firstChoice();
      const fresh = (data as { badges?: BadgeCard[] }).badges;
      if (Array.isArray(fresh)) setNotices(fresh.filter((b) => !opened.current.has(b.id)));
      // A guest at the end of their two months: the sign-up card comes up by itself.
      const after: Moment = view.main.kind === "signup" ? "signup" : next ? next(view) : null;
      // Phase E: saving moves money from 現金 to 存款. The pay lands in 現金
      // first, then the saved part slides across; 淨資產 does not move.
      const saved = action.type === "payday" ? view.money.savings - v.money.savings : 0;
      if (saved > 0) {
        setMoved(saved);
        window.setTimeout(() => setMoved(null), 2600);
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          setV({ ...view, money: { ...view.money, cash: view.money.cash + saved, savings: v.money.savings } });
          setMoment(null);
          window.setTimeout(() => {
            setV(view);
            window.setTimeout(() => setMoment(after), 900);
          }, 250);
          return;
        }
      }
      setV(view);
      setMoment(after);
    } catch {
      setError("連不上，檢查網路再試一次。");
    } finally {
      setBusy(false);
    }
  }

  // Phase C: the unit was done in 課程; the part closes with its recap card.
  async function recapDone(key: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/life/chapter/${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step: "recap" }) });
      if (!res.ok) {
        setError("沒有存到，再試一次。");
        return;
      }
      const fresh = await fetch("/api/life").then((r) => (r.ok ? (r.json() as Promise<LifeView>) : null));
      if (fresh) setV(fresh);
      setMoment(null);
    } catch {
      setError("連不上，檢查網路再試一次。");
    } finally {
      setBusy(false);
    }
  }

  const main = v.main;
  function onMain() {
    if (main.kind === "payday") setMoment("payday");
    else if (main.kind === "card") setMoment("card");
    else if (main.kind === "summary") setMoment("summary");
    else if (main.kind === "bridgePath") setMoment("bridgePath");
    else if (main.kind === "bridgeYear") setMoment("bridgeYear");
    else if (main.kind === "startAdult") void act({ type: "startAdult" });
    else if (main.kind === "signup") setMoment("signup");
  }

  const m = v.money;
  const net = m.cash + m.savings + m.invested - m.debt;
  const pieces = [
    { id: "cash", label: "現金", value: m.cash },
    { id: "savings", label: "存款", value: m.savings },
    { id: "invested", label: "投資", value: m.invested },
    { id: "debt", label: "負債", value: m.debt },
  ] as const;

  // The next step's card: for a chapter, its line, part and lesson; else the month's step.
  const nextPart = main.kind === "chapter" ? CHAPTERS.flatMap((c) => c.parts.map((x) => ({ ...x, of: c.parts.length, skill: c.skill }))).find((x) => x.key === main.key) : undefined;
  const nextStop = nextPart ? v.route.find((r) => r.slug === nextPart.slug) : undefined;
  const partsDone = v.route.reduce((n, r) => n + r.partsDone, 0);
  const partsAll = v.route.reduce((n, r) => n + r.parts, 0);
  const linesDone = v.route.filter((r) => r.status === "done").length;
  const skillRows = v.skills.map((k) => {
    const total = SKILL_PARTS[k.id] ?? 0;
    const done = Math.min(total, k.level - 1);
    const f = total ? done / total : 0;
    const lines = CHAPTERS.filter((c) => c.skill === k.id).map((c) => v.route.find((r) => r.slug === c.slug)?.name ?? "").filter(Boolean);
    return { id: k.id, label: k.label, done, total, f, lines, rank: f >= 1 ? "精通" : f >= 0.66 ? "熟練" : f >= 0.33 ? "上手" : done > 0 ? "入門" : "未起步" };
  });
  const chapterParts = nextPart ? (CHAPTERS.find((c) => c.slug === nextPart.slug)?.parts ?? []) : [];

  // Phase E: a panel appears when it first means something; no zeros on the first visit.
  const showStreak = !guest && streak >= 2;
  const hasCredit = m.credit.cards > 0 || m.credit.studentLoan > 0;
  const showEf = m.efMonths !== null;
  const startedSkills = skillRows.filter((k) => k.done > 0);
  const showSkills = partsDone > 0 && startedSkills.length > 0;
  const firstLocked = v.route.findIndex((r) => r.status === "locked");
  const routeShown = v.route.filter((r, i) => r.status !== "locked" || i === firstLocked);
  const routeSummary = `章節路線：${routeShown
    .map((r) => `${r.name}${r.status === "done" ? "完成" : r.status === "open" ? `進行中 ${r.partsDone}/${r.parts}` : "，下一條"}`)
    .join("、")}。`;
  function openNotice(n: LifeView["phone"][number]) {
    if (n.href) router.push(n.href);
    else if (n.id.startsWith("card:")) setMoment("card");
    else if (n.id === "pay") setMoment("payday");
    else if (n.id.startsWith("bridge:")) setMoment("bridgeYear");
  }

  function endTour(go: boolean) {
    setTour(false);
    if (go && (main.kind === "chapter" || main.kind === "onboard" || main.kind === "adult")) router.push(main.href);
  }
  const p = v.prologue;
  const b = v.bridge;
  const ring = nextStop?.color ?? "var(--life-go)";
  // The 通知 card: what waits (newest first), then the decisions already made, faded. Six rows at most.
  const inbox = [
    ...notices.map((b) => ({ id: `badge:${b.id}`, app: "school" as const, from: "錢途", when: "剛剛", title: badgeNoticeTitle(b.label), body: b.moment, ask: false, open: () => openBadge(b) })),
    ...v.phone.map((n) => ({ id: n.id, app: n.app, from: n.from ?? undefined, when: n.when, title: n.title, body: n.body, ask: asksChoice(n.id), open: () => openNotice(n) })),
  ].slice(0, 6);
  const period = periodLabel(v);
  const faded = v.recent.slice(0, Math.max(0, 6 - inbox.length));
  const olderGroups = faded
    .filter((d) => d.age !== v.ageYears)
    .reduce<{ label: string; rows: typeof faded }[]>((acc, d) => {
      const label = `${zhNumber(d.age)}歲`;
      const g = acc.find((x) => x.label === label);
      if (g) g.rows.push(d);
      else acc.push({ label, rows: [d] });
      return acc;
    }, []);
  const fadedNow = faded.filter((d) => d.age === v.ageYears);
  const hasInbox = inbox.length + faded.length > 0;
  const debtLabel = v.stage === "bridge" ? "學貸" : "負債";
  const moneyRows = pieces.filter((x) => x.value !== 0 || x.id === "cash").map((x) => ({ ...x, label: x.id === "debt" ? debtLabel : x.label }));
  const hint = moneyRows.map((x, i) => `${i === 0 ? "" : x.id === "debt" ? " − " : " + "}${x.label}`).join("");
  const stepTitle = nextPart ? main.label : (STEP_LEAD[main.kind] ?? main.label).replace(/。$/, "");

  return (
    <div ref={homeRef} className={d.home} data-mood={v.mood}>
      {trialNote ? (
        <p className={d.trialNote} role="status">
          這台裝置上的試玩沒有存進帳號。
        </p>
      ) : null}

      {/* Desktop: the shell's sidebar as a floating card, with the life's own lines (TabBar steps aside on /life). */}
      <aside className={d.side} data-life-side aria-label="選單">
        <Link href="/life" className={d.brand}>
          錢途 <span>Finline</span>
        </Link>
        <div className={d.profile}>
          <span className={d.head} aria-hidden>
            <LifeCharacter avatar={avatar} mood={v.mood} size={112} />
          </span>
          <span className={d.profileText}>
            <b>{avatar.name}</b>
            <span>
              {v.timeLabel} · <span className={d.nowrap}>{v.ageYears} 歲</span>
            </span>
            <span className={d.moodWord} data-mood={v.mood}>
              {MOOD_WORD[v.mood]}
            </span>
          </span>
        </div>
        <nav className={d.nav} aria-label="主要分頁">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={d.navItem} aria-current={t.href === "/life" ? "page" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        {showSkills ? (
          <section className={d.sideSkills} aria-labelledby="skills-side-h">
            <h2 id="skills-side-h" className={d.smallTitle}>
              五個能力
            </h2>
            <SkillRows rows={skillRows} />
          </section>
        ) : null}
        <div className={d.sideFoot}>
          <button type="button" className={d.footLink} onClick={() => setTour(true)}>
            使用說明
          </button>
          <Link href="/settings" className={d.footLink}>
            設定
          </Link>
        </div>
      </aside>

      {/* The room fills the page; the character stands in it; the age is written on its wall. */}
      <section className={d.scene} aria-label={`${avatar.name}在${v.place}`} data-tour="scene" data-mood={v.mood}>
        <div className={d.roomBox}>
          <LifeRoom place={v.place} month={Number(v.timeLabel.match(/(\d+)\s*月/)?.[1]) || null} mood={v.mood} fit="wide" />
        </div>
        <div className={d.wall}>
          <p className={d.hello}>
            {greeting}，{avatar.name}
          </p>
          <h1 className={d.age}>
            <span className="sr-only">{avatar.name}的人生：</span>
            <span className={d.ageNum}>{v.ageYears}</span>
            <span className={d.ageUnit}>歲</span>
            <span className={d.ageWhen}>{v.timeLabel}</span>
          </h1>
          <p className={d.place}>{v.place}</p>
          <div className={`${d.wallLine} ${d.deskOnly}`} data-tour="strip">
            <BirthdayLine view={v} ring={ring} />
          </div>
          {partsDone > 0 ? (
            <dl className={`${d.stats} ${d.deskOnly}`}>
              <div>
                <dt>章節</dt>
                <dd>
                  <Link href="/map" className={d.statLink}>
                    {partsDone}
                    <small>/{partsAll}</small>
                  </Link>
                </dd>
              </div>
              <div>
                <dt>走完的路線</dt>
                <dd>
                  {linesDone}
                  <small>/{v.route.length}</small>
                </dd>
              </div>
              {badgeCount > 0 ? (
                <div>
                  <dt>徽章</dt>
                  <dd>
                    <Link href="/groups#badges" className={d.statLink}>
                      {badgeCount}
                    </Link>
                  </dd>
                </div>
              ) : null}
              {showStreak ? (
                <div>
                  <dt>連續</dt>
                  <dd>
                    {streak}
                    <small> 天</small>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
        <div className={d.person}>
          {/* E5: while a saving moves, the character says so. */}
          <p className={d.bubble} aria-live="polite">
            {moved ? `存起來 ${formatMoney(moved)}，現金 → 存款` : MOOD_LINE[v.mood]}
          </p>
          <LifeCharacter avatar={avatar} mood={v.mood} size={278} className={d.hero} title={`${avatar.name}，${MOOD_WORD[v.mood]}`} />
        </div>
        {TABS_V2 ? <FullScreenToggle className={fs.onScene} /> : null}
      </section>

      {/* The next step: one bar under the character. */}
      <section ref={nextRef} className={d.next} data-tour="main" aria-labelledby="next-h" style={{ "--line": ring } as React.CSSProperties}>
        <div className={d.nextRow}>
          <StepRing color={ring} done={nextStop?.partsDone ?? 0} all={nextStop && nextPart ? nextStop.parts : 0} />
          <div className={d.nextText}>
            {nextPart && nextStop ? (
              <button type="button" className={d.kicker} aria-expanded={partsOpen} aria-controls="next-parts" onClick={() => setPartsOpen((o) => !o)}>
                下一章 · {nextStop.name} 第 {nextPart.part} 段{nextMinutes ? ` · 約 ${nextMinutes} 分` : ""}
                <CaretDownIcon size={12} weight="bold" aria-hidden />
              </button>
            ) : (
              <p className={d.kicker}>{STEP_KICKER[main.kind] ?? period}</p>
            )}
            <h2 id="next-h" className={nextPart ? d.nextTitle : d.nextLead}>
              {stepTitle}
            </h2>
          </div>
          <div className={d.nextAct}>
            {main.kind === "onboard" || main.kind === "chapter" || main.kind === "adult" ? (
              <TapLink tone="go" href={main.href} icon={ArrowRightIcon}>
                {main.kind === "chapter" ? "開始" : main.label}
              </TapLink>
            ) : (
              <TapButton tone="go" icon={ArrowRightIcon} onClick={onMain} disabled={busy}>
                {main.label}
              </TapButton>
            )}
          </div>
        </div>
        {partsOpen && chapterParts.length > 0 && nextStop ? (
          <ol id="next-parts" className={d.parts} aria-label={`${nextStop.name}的段落`}>
            {chapterParts.map((x, i) => {
              const st = i < nextStop.partsDone ? "done" : x.key === nextPart?.key ? "now" : "later";
              return (
                <li key={x.key} data-s={st}>
                  <span className={d.partDot} aria-hidden>
                    {st === "done" ? <CheckIcon size={12} weight="bold" /> : null}
                  </span>
                  <span className={d.partName}>{x.moment}</span>
                  <span className={d.partState}>{st === "done" ? "完成" : st === "now" ? (nextMinutes ? `約 ${nextMinutes} 分` : "下一段") : ""}</span>
                </li>
              );
            })}
          </ol>
        ) : null}
        {v.hold ? <p className={d.hold}>{v.hold}</p> : null}
        {error && moment === null ? (
          <p className={d.error} role="alert">
            {error}
          </p>
        ) : null}
        {v.offer ? (
          <div className={`${d.after} ${d.offer}`} style={{ "--offer": v.offer.color } as React.CSSProperties}>
            <div className={d.offerText}>
              <p className={d.offerKick}>{v.offer.recap ? `${v.offer.from} · 你在課程學過這段` : `${v.offer.from} · 剛剛發生的事`}</p>
              <p className={d.offerTitle}>{v.offer.moment}</p>
              <p className={d.offerLine}>
                {v.offer.holdsSoon ? "這個月結束前，先把這段過完。" : (v.offer.recap?.lesson ?? v.offer.line ?? v.offer.said ?? "")}
              </p>
            </div>
            {v.offer.recap ? (
              <TapButton small disabled={busy} icon={ArrowRightIcon} onClick={() => recapDone(v.offer!.key)}>
                繼續
              </TapButton>
            ) : (
              <TapLink small href={v.offer.href} icon={ArrowRightIcon}>
                搞懂剛剛發生什麼
              </TapLink>
            )}
          </div>
        ) : v.upcoming.length ? (
          <p className={d.after}>之後：{v.upcoming.map((u) => `${u.when} ${u.line}「${u.moment}」`).join(" · ")}</p>
        ) : null}
      </section>

      {/* Desktop: 通知 and the money in one card on the right. On a phone, two cards. */}
      <div className={d.right}>
        <section className={d.inbox} aria-labelledby="inbox-h" data-tour="phone">
          <div className={d.cardHead}>
            <h2 id="inbox-h">通知</h2>
            {inbox.length ? <span className={d.count}>{inbox.length} 則</span> : null}
          </div>
          <div className={d.inboxList}>
            {!hasInbox ? <p className={d.empty}>沒有新通知</p> : null}
            {inbox.length || fadedNow.length ? (
              <div className={d.group}>
                <p className={d.groupLabel}>{period}</p>
                {inbox.map((n, i) => (
                  <PhoneNotice key={n.id} variant="row" index={i} app={n.app} from={n.from} when={n.when} title={n.title} body={n.body} ask={n.ask} onOpen={n.open} />
                ))}
                {fadedNow.map((x, i) => (
                  <Answered key={`now${i}`} row={x} />
                ))}
              </div>
            ) : null}
            {olderGroups.map((g) => (
              <div key={g.label} className={d.group}>
                <p className={d.groupLabel}>{g.label}</p>
                {g.rows.map((x, i) => (
                  <Answered key={i} row={x} />
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className={d.money} data-tour="money" aria-labelledby="money-h">
          <div className={d.moneyHead}>
            <h2 id="money-h">錢</h2>
            <span className={d.hint}>{hint}</span>
          </div>
          <p className={d.worth}>
            <span className="sr-only">淨資產 </span>
            <NumberTicker value={net} unit={false} />
          </p>
          <div className={d.bar} aria-hidden>
            {pieces.map((x) => (x.value > 0 || (moved && (x.id === "cash" || x.id === "savings")) ? <span key={x.id} className={d.barPiece} data-piece={x.id} style={{ flexGrow: x.value }} /> : null))}
          </div>
          <dl className={d.moneyRows}>
            {/* Only what they have: a 0 under 投資 and 負債 is noise until it isn't. */}
            {moneyRows.map((x) => (
              <div key={x.id}>
                <dt>
                  <span className={d.swatch} data-piece={x.id} aria-hidden />
                  {x.label}
                </dt>
                <dd>
                  <NumberTicker value={x.value} unit={false} />
                </dd>
              </div>
            ))}
          </dl>
          {showEf ? (
            <p className={d.ef}>
              緊急預備金 <b>{m.efMonths} 個月</b>
              <span>{m.efMonths !== null && m.efMonths >= 3 ? "存滿三個月了，可以開始想投資" : "存滿三個月，就能開始投資"}</span>
            </p>
          ) : null}
          {hasCredit ? (
            <button type="button" className={d.creditLink} onClick={() => setCredit(true)}>
              信用紀錄：{m.credit.late ? "有遲繳" : "有紀錄"}，看報告
              <ArrowRightIcon size={14} weight="bold" aria-hidden />
            </button>
          ) : null}
        </section>
      </div>

      {/* Phone only: the birthday line, the skills and the route, as cards under the money. */}
      <section className={`${d.card} ${d.phoneOnly}`} aria-labelledby="years-h" data-tour="strip">
        <h2 id="years-h" className={d.smallTitle}>
          生日站
        </h2>
        <BirthdayLine view={v} ring={ring} compact />
      </section>
      {showSkills ? (
        <section className={`${d.card} ${d.phoneOnly}`} aria-labelledby="skills-h">
          <h2 id="skills-h" className={d.smallTitle}>
            五個能力
          </h2>
          <SkillRows rows={skillRows} />
        </section>
      ) : null}
      <section className={`${d.card} ${d.phoneOnly}`} aria-labelledby="route-h">
        <div className={s.routeHead}>
          <h2 id="route-h" className={d.smallTitle}>
            章節路線
          </h2>
          {partsDone > 0 ? (
            <Link href="/map" className={s.routeCount}>
              章節 {partsDone}/{partsAll}
            </Link>
          ) : null}
        </div>
        <ol className={s.route} data-tour="route" aria-label={routeSummary}>
          {routeShown.map((r) => (
            <li key={r.slug} className={s.stop} data-status={r.status} style={{ "--line": r.color } as React.CSSProperties}>
              <span className={s.dot} aria-hidden />
              <span className={s.stopName}>{r.name}</span>
              <span className={s.stopState} aria-hidden>
                {r.status === "done" ? "完成" : r.status === "open" ? `${r.partsDone}/${r.parts}` : ""}
              </span>
              <span className="sr-only">{r.status === "done" ? "完成" : r.status === "open" ? `進行中，${r.partsDone}/${r.parts}` : "還沒開始"}</span>
            </li>
          ))}
        </ol>
        {v.milestones.length ? (
          <div className={s.badges} aria-label="里程碑">
            {v.milestones.map((x) => (
              <span key={x.id} className={s.badge}>
                <MedalIcon size={14} weight="fill" aria-hidden /> {x.label}
              </span>
            ))}
          </div>
        ) : null}
        {v.stage !== "adult" ? null : (
          <p className={s.muted}>
            每個月的細節在 <Link href="/turn">這個月</Link>。
          </p>
        )}
      </section>

      {/* ---------- Phase C: the lesson after the decision ---------- */}
      {v.offer ? (
        <MomentCard
          open={moment === "offer"}
          kicker={v.offer.recap ? `${v.offer.from} · 你在課程學過這段` : v.offer.from}
          title={v.offer.moment}
          onDismiss={() => setMoment(null)}
          actions={
            <div className={s.choices}>
              {v.offer.recap ? (
                <TapButton tone="go" block disabled={busy} icon={ArrowRightIcon} onClick={() => recapDone(v.offer!.key)}>
                  繼續
                </TapButton>
              ) : (
                <TapLink tone="go" block href={v.offer.href} icon={ArrowRightIcon}>
                  搞懂剛剛發生什麼
                </TapLink>
              )}
              {v.offer.recap ? null : (
                <TapButton block onClick={() => setMoment(null)}>
                  先過這個月
                </TapButton>
              )}
            </div>
          }
        >
          <OfferText offer={v.offer} />
          {error ? <p className={s.error} role="alert">{error}</p> : null}
        </MomentCard>
      ) : null}

      {/* ---------- payday ---------- */}
      {p ? (
        <MomentCard
          open={moment === "payday"}
          kicker={p.hasJob ? "發薪日" : "這個月"}
          title={p.hasJob ? "薪資單" : "零用錢進來了"}
          lead={p.hasJob ? `${employer}的薪水加上零用錢 ${formatMoney(p.preview.allowance)}（零用錢是示意）。` : `家裡給的零用錢 ${formatMoney(p.preview.allowance)}（示意）。`}
          onDismiss={() => setMoment(null)}
          actions={
            <div className={s.choices}>
              <p className={s.muted}>錢一進來，先存多少？</p>
              <TapButton tone="go" block disabled={busy} onClick={() => act({ type: "payday", save: "some" }, (x) => (x.prologue?.phase === "card" ? "card" : "summary"))}>
                先存三成 {formatMoney(p.preview.save.some)}
              </TapButton>
              <TapButton block disabled={busy} onClick={() => act({ type: "payday", save: "most" }, (x) => (x.prologue?.phase === "card" ? "card" : "summary"))}>
                先存六成 {formatMoney(p.preview.save.most)}
              </TapButton>
              <TapButton block disabled={busy} onClick={() => act({ type: "payday", save: "none" }, (x) => (x.prologue?.phase === "card" ? "card" : "summary"))}>
                這個月不先存
              </TapButton>
            </div>
          }
        >
          {p.preview.slip ? <Payslip slip={p.preview.slip} employer={employer} /> : null}
          <div className={s.rows}>
            <div className={s.rowLine}>
              <span>這個月進來</span>
              <span className={s.num}>{formatMoney(p.preview.income)}</span>
            </div>
          </div>
          {error ? <p className={s.error} role="alert">{error}</p> : null}
        </MomentCard>
      ) : null}

      {/* ---------- the month's message ---------- */}
      {p?.card ? (
        <MomentCard
          open={moment === "card"}
          kicker="手機"
          title={p.card.title}
          onDismiss={() => setMoment(null)}
          actions={
            <div className={s.choices}>
              {p.card.options.map((o) => (
                <TapButton key={o.id} block disabled={busy || !o.affordable} onClick={() => act({ type: "card", option: o.id }, () => "summary")}>
                  {o.label}
                  {!o.affordable ? <span className={s.choiceNote}>錢不夠</span> : null}
                </TapButton>
              ))}
            </div>
          }
        >
          <div className={s.message}>
            {p.card.from ? <span className={s.from}>{p.card.from}</span> : null}
            {p.card.body}
          </div>
          {error ? <p className={s.error} role="alert">{error}</p> : null}
        </MomentCard>
      ) : null}

      {/* ---------- month end ---------- */}
      {p ? (
        <MomentCard
          open={moment === "summary"}
          kicker={v.timeLabel}
          title="這個月"
          onDismiss={() => setMoment(null)}
          actions={
            <div className={s.choices}>
              {v.whatIf ? (
                <TapButton block icon={ArrowCounterClockwiseIcon} onClick={() => setMoment("whatIf")}>
                  如果當初…
                </TapButton>
              ) : null}
              {v.hold && main.kind === "chapter" ? (
                <>
                  <p className={s.muted}>{v.hold}</p>
                  <TapLink tone="go" block href={main.href} icon={ArrowRightIcon}>
                    去過這一段
                  </TapLink>
                </>
              ) : (
                <TapButton tone="go" block disabled={busy} icon={ArrowRightIcon} onClick={() => act({ type: "endMonth" }, (x) => (x.recap ? "recap" : x.offer ? "offer" : null))}>
                  {p.month + 1 >= p.months ? "畢業" : "下個月"}
                </TapButton>
              )}
            </div>
          }
        >
          {p.result ? <p className={s.result}>{p.result}</p> : null}
          <div className={s.rows}>
            <div className={s.rowLine}>
              <span>進來</span>
              <span className={`${s.num} ${s.up}`}>{formatMoney(p.income, { sign: true })}</span>
            </div>
            <div className={s.rowLine}>
              <span>先存起來</span>
              <span className={s.num}>{formatMoney(p.saved)}</span>
            </div>
            <div className={s.rowLine}>
              <span>月底要付（手機月租）</span>
              <span className={`${s.num} ${p.monthlyCosts ? s.down : ""}`}>{formatMoney(-p.monthlyCosts, { sign: true })}</span>
            </div>
          </div>
          {error ? <p className={s.error} role="alert">{error}</p> : null}
        </MomentCard>
      ) : null}

      {/* ---------- 如果當初 ---------- */}
      {v.whatIf ? (
        <MomentCard
          open={moment === "whatIf"}
          kicker="如果當初"
          title={v.whatIf.card.title}
          lead="同一個月，換一個選擇。看完就消失，不會改變你的人生。"
          onDismiss={() => setMoment("summary")}
          actions={
            <TapButton tone="go" block disabled={busy} onClick={() => act({ type: "whatIf" }, () => "summary")}>
              回到我的人生
            </TapButton>
          }
        >
          <div className={s.compare}>
            {[{ ...v.whatIf.real, real: true, affordable: true }, ...v.whatIf.others.map((o) => ({ ...o, real: false }))].map((o) => (
              <div key={o.option} className={s.branch} data-real={o.real ? "1" : undefined}>
                <span className={s.branchLabel}>
                  {o.real ? "你選的：" : ""}
                  {o.label}
                </span>
                {o.affordable ? (
                  <>
                    <span>
                      現金 <span className={s.num}>{formatMoney(o.cash)}</span>
                    </span>
                    <span>
                      存款 <span className={s.num}>{formatMoney(o.bank)}</span>
                    </span>
                    {v.whatIf!.others.some((x) => x.monthly !== v.whatIf!.real.monthly) ? (
                      <span>
                        每月要付 <span className={s.num}>{formatMoney(o.monthly)}</span>
                      </span>
                    ) : null}
                    <span className={s.muted}>{o.result}</span>
                  </>
                ) : (
                  <span className={s.muted}>那時候錢不夠選這個。</span>
                )}
              </div>
            ))}
          </div>
          {error ? <p className={s.error} role="alert">{error}</p> : null}
        </MomentCard>
      ) : null}

      {/* ---------- birthday ---------- */}
      {v.recap ? (
        <MomentCard
          open={moment === "recap"}
          kicker="生日"
          title={`${v.recap.age} 歲的這一年`}
          onDismiss={() => setMoment(null)}
          actions={
            <TapButton tone="go" block disabled={busy} onClick={() => act({ type: "seenRecap" })}>
              繼續
            </TapButton>
          }
        >
          <div className={s.rows}>
            <div className={s.rowLine}>
              <span>最好的決定</span>
              <span>{v.recap.best ?? "—"}</span>
            </div>
            <div className={s.rowLine}>
              <span>最想重來的</span>
              <span>{v.recap.worst ?? "—"}</span>
            </div>
            <div className={s.rowLine}>
              <span>淨資產</span>
              {/* 2026-12-06: a birthday's change is plain ink, never red or green. */}
              <span className={s.num}>
                {formatMoney(v.recap.netWorthEnd - v.recap.netWorthStart, { sign: true })}
              </span>
            </div>
          </div>
        </MomentCard>
      ) : null}

      {/* ---------- the bridge: 18 to 22 ---------- */}
      {b ? (
        <>
          <MomentCard
            open={moment === "bridgePath"}
            kicker="畢業了"
            title="十八歲之後"
            lead="念大學，或先去工作。兩條路的錢都不一樣。"
            onDismiss={() => setMoment(null)}
            actions={
              <div className={s.choices}>
                <TapButton block disabled={busy} onClick={() => act({ type: "bridgePath", path: "university" })}>
                  念大學
                </TapButton>
                <TapButton block disabled={busy} onClick={() => act({ type: "bridgePath", path: "work" })}>
                  去工作
                </TapButton>
              </div>
            }
          >
            {error ? <p className={s.error} role="alert">{error}</p> : null}
          </MomentCard>
          {b.card && b.yearMoney ? (
            <MomentCard
              open={moment === "bridgeYear"}
              kicker={v.timeLabel}
              title={b.card.title}
              lead={b.card.body}
              onDismiss={() => setMoment(null)}
              actions={
                <div className={s.choices}>
                  {b.card.options.map((o) => (
                    <TapButton key={o.id} block disabled={busy} onClick={() => act({ type: "bridgeYear", option: o.id })}>
                      {o.label}
                    </TapButton>
                  ))}
                </div>
              }
            >
              <div className={s.rows}>
                <div className={s.rowLine}>
                  <span>一年收入（示意）</span>
                  <span className={s.num}>{formatMoney(b.yearMoney.income)}</span>
                </div>
                <div className={s.rowLine}>
                  <span>一年生活費（示意）</span>
                  <span className={s.num}>{formatMoney(b.yearMoney.spending)}</span>
                </div>
                {b.yearMoney.loan ? (
                  <div className={s.rowLine}>
                    <span>學貸（示意）</span>
                    <span className={s.num}>{formatMoney(b.yearMoney.loan)}</span>
                  </div>
                ) : null}
              </div>
              <p className={s.muted}>{b.yearMoney.note}</p>
              {error ? <p className={s.error} role="alert">{error}</p> : null}
            </MomentCard>
          ) : null}
        </>
      ) : null}

      {/* ---------- a guest's two months are up: save the life ---------- */}
      {guest ? (
        <MomentCard
          open={moment === "signup"}
          kicker={v.main.kind === "signup" ? "兩個月過完了" : "存下你的人生"}
          title={TABS_V2 ? "留住你的進度" : "存下這個人生，下次接著過"}
          lead="建一個帳號，角色、學校和這兩個月的每個選擇都會跟著你。沒有存的話，只留在這台裝置上。"
          onDismiss={() => setMoment(null)}
          actions={
            <div className={s.choices}>
              {TABS_V2 ? (
                // Rebuild Phase 2: one field, here, with the character's nickname already in it.
                <KeepProgress bare next="/life" defaultName={avatar.name} onDecline={() => setMoment(null)} />
              ) : (
                <>
                  <TapLink tone="go" block href="/signup?next=/life" icon={ArrowRightIcon}>
                    建立帳號，繼續過
                  </TapLink>
                  <TapButton block onClick={() => setMoment(null)}>
                    先不要
                  </TapButton>
                </>
              )}
            </div>
          }
        />
      ) : null}

      {/* ---------- C4: the tour offer, once ---------- */}
      <MomentCard
        // Rebuild Phase 2: the tour is offered after sign-up, never to a guest (the story keeps it un-offered until then).
        open={v.tourOffer && !(TABS_V2 && guest) && !offerAnswered && moment === null && !tour}
        title="要看一下畫面怎麼看嗎？"
        onDismiss={() => answerTourOffer(false)}
        actions={
          <div className={s.choices}>
            <TapButton tone="go" block onClick={() => answerTourOffer(true)}>
              好
            </TapButton>
            <TapButton block onClick={() => answerTourOffer(false)}>
              不用
            </TapButton>
          </div>
        }
      />

      <LifeTour
        steps={tourSteps(v, { skills: showSkills, messages: hasInbox })}
        open={tour}
        finishLabel={main.kind === "chapter" ? main.label : "知道了"}
        onFinish={() => endTour(true)}
        onSkip={() => endTour(false)}
      />

      {sharing ? <BadgeShareSheet badge={sharing} avatar={avatar} onClose={() => setSharing(null)} /> : null}
      <BottomSheet open={credit} onClose={() => setCredit(false)} title="信用紀錄">
        <p className={s.muted}>像聯徵報告一樣：有沒有卡、有沒有遲繳、欠多少。</p>
        <dl className={s.dl}>
          <dt>狀態</dt>
          <dd>{m.credit.summary}</dd>
          <dt>信用卡</dt>
          <dd>{m.credit.cards ? `${m.credit.cards} 張` : "無"}</dd>
          <dt>遲繳紀錄</dt>
          <dd>{m.credit.late ? "有" : "無"}</dd>
          <dt>循環信用</dt>
          <dd>{m.credit.revolving ? "有" : "無"}</dd>
          <dt>卡費欠款</dt>
          <dd>{formatMoney(m.credit.owed)}</dd>
          <dt>分期</dt>
          <dd>{m.credit.installments ? `${m.credit.installments} 筆` : "無"}</dd>
          {m.credit.studentLoan ? (
            <>
              <dt>學貸</dt>
              <dd>{formatMoney(m.credit.studentLoan)}</dd>
            </>
          ) : null}
        </dl>
        <TapButton tone="go" block onClick={() => setCredit(false)}>
          知道了
        </TapButton>
      </BottomSheet>
    </div>
  );
}

/** The five skills as rows: the letter, four steps, the rank (the radar retired 2026-12-06). */
function SkillRows({ rows }: { rows: { id: Skill; label: string; f: number; done: number; total: number; rank: string }[] }) {
  return (
    <ol className={d.skills} data-tour="skills">
      {rows.map((k) => {
        const on = k.done > 0 ? Math.max(1, Math.round(k.f * 4)) : 0;
        return (
          <li key={k.id} className={d.skill} data-started={k.done > 0 ? "1" : undefined}>
            <span className={d.skillName}>{k.label}</span>
            <span className={d.segs} aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <i key={i} data-on={i < on ? "1" : undefined} />
              ))}
            </span>
            <span className={d.rank}>
              {k.rank}
              <span className="sr-only">
                ，{k.done}/{k.total} 段
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The next step's ring: the chapter's parts done, in its line's colour; a full ring for a month's step. */
function StepRing({ color, done, all }: { color: string; done: number; all: number }) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const f = all > 0 ? done / all : 1;
  return (
    <svg className={d.ring} viewBox="0 0 46 46" aria-hidden style={{ "--line": color } as React.CSSProperties}>
      <circle cx="23" cy="23" r={r} className={d.ringTrack} />
      {f > 0 ? <circle cx="23" cy="23" r={r} className={d.ringArc} strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 23 23)" /> : null}
    </svg>
  );
}

/** A decision already made, faded under the 通知: not a button. */
function Answered({ row }: { row: RecentDecision }) {
  return (
    <div className={d.answered}>
      <span className={d.answeredMeta}>已回覆</span>
      <span className={d.answeredTitle}>{row.label}</span>
      <span className={d.answeredBody}>你選了：{row.choice}</span>
    </div>
  );
}

/** What just happened, the one line that ties it to the lesson, or the recap's lesson. */
function OfferText({ offer }: { offer: NonNullable<LifeView["offer"]> }) {
  return (
    <>
      {offer.said ? <p className={s.offerSaid}>{offer.said}</p> : null}
      {offer.recap ? <p className={s.offerLine}>{offer.recap.lesson}</p> : offer.line ? <p className={s.offerLine}>{offer.line}</p> : null}
    </>
  );
}
