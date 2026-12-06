"use client";

/**
 * 人生 home (Phase 2): where they live, the character, the money facts, the
 * five skills, the phone, one main button, the chapter route. Every number
 * comes from the server (lib/lifeGame/lifeView.ts); a tap sends a choice id
 * to /api/life/action and the screen shows what comes back.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BadgeShareSheet } from "@/components/groups/BadgeShelf";
import { badgeNoticeTitle, type BadgeCard } from "@/lib/groups/badgeMoment";
import type { Avatar } from "@/lib/avatar";
import { getLine } from "@/lib/lines";
import { lineLetters } from "@/lib/design/lineCode";
import { lineVars } from "@/lib/design/lineVars";
import { CHAPTERS, type Skill } from "@/lib/lifeGame/chapters";
import type { LifeView } from "@/lib/lifeGame/lifeView";
import type { StoryAction } from "@/lib/lifeGame/story";
import { LifeCharacter } from "./LifeCharacter";
import { LifeRoom } from "./LifeRoom";
import { LifeStrip } from "./LifeStrip";
import { LifeTour, type TourStep } from "./LifeTour";
import { Payslip } from "./Payslip";
import { BottomSheet } from "./ui/BottomSheet";
import { MomentCard } from "./ui/MomentCard";
import { NumberTicker, formatMoney } from "./ui/NumberTicker";
import { PhoneNotice } from "./ui/PhoneNotice";
import { TapButton, TapLink } from "./ui/TapButton";
import {
  ArrowCounterClockwiseIcon,
  ArrowRightIcon,
  CaretRightIcon,
  CheckIcon,
  FireIcon,
  HouseIcon,
  IdentificationCardIcon,
  LifebuoyIcon,
  MedalIcon,
  QuestionIcon,
} from "./ui/icons";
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

function tourSteps(v: LifeView): TourStep[] {
  return [
    { target: null, title: "這是你的人生", body: `${v.timeLabel}，${v.ageYears} 歲。接下來每個月都有錢要安排、有事要決定。先帶你看一下這個畫面。` },
    { target: "strip", title: "你走到哪裡了", body: "從高中、18 到 22 歲，一直到出社會。高中一個月走一步，18 歲之後一年走一步。" },
    { target: "scene", title: "這是你", body: "錢夠不夠用，看角色的樣子就知道。點一下會揮手。" },
    { target: "money", title: "你的錢", body: "現金、存款、投資加起來，扣掉負債，就是淨資產。每個決定都會改變這些數字。" },
    { target: "skills", title: "五個能力", body: "賺、管、借、守、長。每玩完一章裡的一段，對應的能力升一級。" },
    { target: "phone", title: "手機", body: "帳單、打工、朋友的訊息都從這裡來。有些要你做決定，看清楚再選。" },
    { target: "route", title: "章節路線", body: "每一條課程線，都會在人生裡用得到的時候出現。" },
    { target: "main", title: "藍色按鈕永遠是下一步", body: "每一章會先問你幾題，猜錯沒關係，這不算分。玩完再答一次。" },
  ];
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
  welcome = false,
  trialDropped = false,
  autoStart = false,
  guest = false,
  badges = [],
}: {
  initial: LifeView;
  avatar: Avatar;
  employer: string;
  /** Days in a row with at least one action (Taipei time). */
  streak?: number;
  /** The next chapter part's lesson length, when the next step is one. */
  nextMinutes?: number | null;
  welcome?: boolean;
  /** D8: this device had a guest life, and the account kept its own. Said once. */
  trialDropped?: boolean;
  /** Just started: open the month's first step at once (first ten minutes, Phase 1). */
  autoStart?: boolean;
  /** A guest's life (lib/lifeGame/guest.ts): played through /api/life/guest, no streak, no 徽章. */
  guest?: boolean;
  /** 徽章 whose 「你拿到徽章」 notice is not opened yet (lib/ledger/server badgeNotices). */
  badges?: BadgeCard[];
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [moment, setMoment] = useState<Moment>(
    autoStart && initial.main.kind === "payday" ? "payday" : initial.main.kind === "signup" ? "signup" : initial.recap && !welcome ? "recap" : null,
  );
  const [tour, setTour] = useState(welcome);
  // D8: shown on this visit only; the address loses ?trial so a reload doesn't say it again.
  const [trialNote] = useState(trialDropped);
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
      setV(view);
      const fresh = (data as { badges?: BadgeCard[] }).badges;
      if (Array.isArray(fresh)) setNotices(fresh.filter((b) => !opened.current.has(b.id)));
      // A guest at the end of their two months: the sign-up card comes up by itself.
      setMoment(view.main.kind === "signup" ? "signup" : next ? next(view) : null);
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
  const nextLine = nextPart ? getLine(nextPart.slug) : undefined;
  const skillRows = v.skills.map((k) => {
    const total = SKILL_PARTS[k.id] ?? 0;
    const done = Math.min(total, k.level - 1);
    const f = total ? done / total : 0;
    const lines = CHAPTERS.filter((c) => c.skill === k.id).map((c) => v.route.find((r) => r.slug === c.slug)?.name ?? "").filter(Boolean);
    return { id: k.id, label: k.label, done, total, f, lines, rank: f >= 1 ? "精通" : f >= 0.66 ? "熟練" : f >= 0.33 ? "上手" : done > 0 ? "入門" : "未起步" };
  });
  const chapterParts = nextPart ? (CHAPTERS.find((c) => c.slug === nextPart.slug)?.parts ?? []) : [];

  function endTour(go: boolean) {
    setTour(false);
    if (go && (main.kind === "chapter" || main.kind === "onboard" || main.kind === "adult")) router.push(main.href);
    else if (welcome) router.replace("/life");
  }
  const p = v.prologue;
  const b = v.bridge;

  return (
    <div className={`${s.body} ${s.dash}`}>
      {trialNote ? (
        <p className={s.trialNote} role="status">
          這台裝置上的試玩沒有存進帳號。
        </p>
      ) : null}
      {/* The top as a metro station sign (2026-12-05): the player's life is the
          station, the next line is 下一站 with its station badge (white, ringed in
          the line's colour, as on the Taipei MRT), and the figures read like a
          ticket gate. Under the board, the line's colour band and the life strip. */}
      <header className={s.top} style={{ "--line": nextStop?.color ?? "var(--life-go)" } as React.CSSProperties}>
        <div className={s.board}>
          <div className={s.station}>
            <h1 className={s.helloName}>{avatar.name}的人生</h1>
            <p className={s.when}>
              {v.timeLabel} · {v.ageYears} 歲
            </p>
          </div>
          <button type="button" className={s.howTo} onClick={() => setTour(true)}>
            <QuestionIcon size={18} aria-hidden /> 怎麼玩
          </button>
          <p className={s.toward}>
            <span className={s.stationBadge} aria-hidden>
              {nextLine && nextPart ? (
                <>
                  <b>{lineLetters(nextLine)}</b>
                  {String(nextPart.part).padStart(2, "0")}
                </>
              ) : (
                String(linesDone + 1).padStart(2, "0")
              )}
            </span>
            <span className={s.towardText}>
              <span className={s.towardKick}>{nextStop ? "下一站" : "這個月"}</span>
              <span className={s.towardName}>{nextStop ? nextStop.name : main.label}</span>
            </span>
            <ArrowRightIcon className={s.towardArrow} size={20} weight="bold" aria-hidden />
          </p>
          <dl className={s.gate}>
            {guest ? null : (
              <div>
                <dt>連續</dt>
                <dd>
                  {streak > 0 ? <FireIcon className={s.flame} size={16} weight="fill" aria-hidden /> : null}
                  {streak}
                  <small> 天</small>
                </dd>
              </div>
            )}
            <div>
              <dt>章節</dt>
              <dd>
                {partsDone}
                <small>/{partsAll}</small>
              </dd>
            </div>
            <div>
              <dt>淨資產</dt>
              <dd className={net < 0 ? s.gateDown : undefined}>{formatMoney(net).replace(" ", "")}</dd>
            </div>
          </dl>
        </div>
        <div className={s.stripRow} data-tour="strip">
          <LifeStrip view={v} />
        </div>
      </header>

      {/* On a phone both columns vanish (display: contents) and their parts line up by `order`. */}
      <div className={s.mainCol}>
        <section className={s.next} data-tour="main" style={nextLine ? lineVars(nextLine) : ({ "--line": "var(--life-go)" } as React.CSSProperties)}>
          <p className={s.nextKicker}>
            {nextLine ? <span className={s.lineChip}>{lineLetters(nextLine)}</span> : <i className={s.lineBar} aria-hidden />}
            {nextPart && nextStop ? <>下一章</> : <>這個月 · {v.timeLabel}</>}
          </p>
          {/* A chapter: the line as the title, its parts as a path below. */}
          <h2 className={s.nextTitle}>{nextPart && nextStop ? nextStop.name : main.label}</h2>
          {nextPart && nextLine ? (
            <p className={s.nextLead}>{nextLine.name === nextStop?.name ? nextLine.short : "朋友和陌生人傳來的訊息，等你決定怎麼回。"}</p>
          ) : STEP_LEAD[main.kind] ? (
            <p className={s.nextLead}>{STEP_LEAD[main.kind]}</p>
          ) : null}
          {v.hold ? <p className={s.holdNote}>{v.hold}</p> : null}
          {nextPart && nextStop ? (
            <div className={s.nextProg}>
              <span className={s.nextTrack} aria-hidden>
                <i style={{ width: `${Math.round((nextStop.partsDone / nextStop.parts) * 100)}%` }} />
              </span>
              <span>
                {nextStop.partsDone} / {nextStop.parts} 段 · {v.skills.find((k) => k.id === nextPart.skill)?.label} +1
              </span>
            </div>
          ) : null}
          {chapterParts.length > 1 && nextStop ? (
            <ol className={s.parts} aria-label={`${nextStop.name}的段落`}>
              {chapterParts.map((x, i) => {
                const st = i < nextStop.partsDone ? "done" : x.key === nextPart?.key ? "now" : "later";
                return (
                  <li key={x.key} className={s.partRow} data-s={st}>
                    <span className={s.partDot} aria-hidden>
                      {st === "done" ? <CheckIcon size={12} weight="bold" /> : null}
                    </span>
                    <span className={s.partText}>
                      <span className={s.partName}>{x.moment}</span>
                      <span className={s.partLead}>{x.lead}</span>
                    </span>
                    <span className={s.partState}>{st === "done" ? "完成" : st === "now" ? (nextMinutes ? `約 ${nextMinutes} 分` : "下一段") : ""}</span>
                  </li>
                );
              })}
            </ol>
          ) : null}
          {error && moment === null ? (
            <p className={s.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={s.nextAct}>
            {main.kind === "onboard" || main.kind === "chapter" || main.kind === "adult" ? (
              <TapLink tone="go" href={main.href} icon={ArrowRightIcon}>
                {main.kind === "chapter" ? "開始這一段" : main.label}
              </TapLink>
            ) : (
              <TapButton tone="go" icon={ArrowRightIcon} onClick={onMain} disabled={busy}>
                {main.label}
              </TapButton>
            )}
          </div>
          {v.offer ? <OfferBlock offer={v.offer} busy={busy} onRecap={recapDone} /> : null}
        </section>

        <section className={s.routeArea} aria-labelledby="route-h">
          <div className={s.routeHead}>
            <h2 id="route-h" className={s.sectionTitle}>
              章節路線
            </h2>
            <span className={s.routeCount}>
              {linesDone} / {v.route.length} 條完成
            </span>
          </div>
          <ol className={s.route} data-tour="route">
            {v.route.map((r) => (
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
        {/* The phone and the five skills, under the route (2026-12-05): a real
            handset with the notices on its lock screen, and the skills as a
            pentagon, one axis each, with the lines that build them. */}
        <div className={s.pocket}>
          <section className={s.phoneArea} aria-labelledby="phone-h">
            <h2 id="phone-h" className={s.sectionTitle}>
              手機
            </h2>
            <div className={s.handset} data-tour="phone" style={{ "--line": nextStop?.color ?? "var(--life-go)" } as React.CSSProperties}>
              <div className={s.screen}>
                <div className={s.statusBar} aria-hidden>
                  <span>9:41</span>
                  <span className={s.island} />
                  <span className={s.statusIcons}>
                    <span className={s.signal}>
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className={s.battery} />
                  </span>
                </div>
                <p className={s.lock}>
                  <span className={s.lockDate}>
                    {v.timeLabel.split("·")[0]?.trim()} · {v.ageYears} 歲
                  </span>
                  <span className={s.lockBig}>{v.timeLabel.split("·").pop()?.trim()}</span>
                </p>
                <div className={s.phone}>
                  {v.phone.length === 0 && notices.length === 0 ? <p className={s.empty}>沒有新通知</p> : null}
                  {notices.slice(0, 3).map((b, i) => (
                    <PhoneNotice key={`badge:${b.id}`} index={i} app="school" from="錢途" when="剛剛" title={badgeNoticeTitle(b.label)} body={b.moment} onOpen={() => openBadge(b)} />
                  ))}
                  {v.phone.slice(0, Math.max(0, 3 - notices.length)).map((n, i) => (
                    <PhoneNotice
                      key={n.id}
                      index={notices.length + i}
                      app={n.app}
                      from={n.from ?? undefined}
                      when={n.when}
                      title={n.title}
                      body={n.body}
                      onOpen={() => {
                        if (n.href) router.push(n.href);
                        else if (n.id.startsWith("card:")) setMoment("card");
                        else if (n.id === "pay") setMoment("payday");
                        else if (n.id.startsWith("bridge:")) setMoment("bridgeYear");
                      }}
                    />
                  ))}
                </div>
                <span className={s.homeBar} aria-hidden />
              </div>
            </div>
          </section>
          <section className={s.skillsArea} aria-labelledby="skills-h">
            <h2 id="skills-h" className={s.sectionTitle}>
              五個能力
            </h2>
            <div className={s.skills} data-tour="skills">
              <SkillRadar skills={skillRows} />
              <ol className={s.skillList}>
                {skillRows.map((k) => (
                  <li key={k.id} className={s.skill} data-skill={k.id}>
                    <span className={s.skillName}>{k.label}</span>
                    <span className={s.skillText}>
                      <span className={s.skillRank}>{k.rank}</span>
                      <span className={s.skillLines}>{k.lines.join("、")}</span>
                    </span>
                    <span className={s.skillCount}>
                      {k.done}/{k.total}
                      <span className="sr-only"> 段</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
      </div>

      <aside className={s.lifeCol} aria-label={`${avatar.name}的生活`}>
        <section className={s.scene} aria-label={`${avatar.name}在${v.place}`} data-tour="scene" data-mood={v.mood}>
          <LifeRoom place={v.place} month={Number(v.timeLabel.match(/(\d+)\s*月/)?.[1]) || null} mood={v.mood} />
          <span className={s.place}>
            <HouseIcon size={14} weight="bold" aria-hidden /> {v.place}
          </span>
          <p className={s.bubble}>{MOOD_LINE[v.mood]}</p>
          <LifeCharacter avatar={avatar} mood={v.mood} size={132} className={s.hero} title={`${avatar.name}，${MOOD_WORD[v.mood]}`} />
        </section>

        <div className={s.money} data-tour="money">
          <div className={s.worthHead}>
            <span className={s.worthLabel}>淨資產</span>
            <span className={s.worthHint}>現金＋存款＋投資−負債</span>
          </div>
          <p className={`${s.worth} ${net < 0 ? s.down : ""}`}>
            <span className={s.worthUnit}>NT$</span>
            <NumberTicker value={net} unit={false} />
          </p>
          <div className={s.bar} aria-hidden>
            {pieces.map((x) => (x.value > 0 ? <span key={x.id} className={s.barPiece} data-piece={x.id} style={{ flexGrow: x.value }} /> : null))}
          </div>
          <dl className={s.legend}>
            {/* Only what they have: a 0 under 投資 and 負債 is noise until it isn't. */}
            {pieces.filter((x) => x.value !== 0 || x.id === "cash").map((x) => (
              <div key={x.id} className={s.legendItem}>
                <dt>
                  <span className={s.swatch} data-piece={x.id} aria-hidden />
                  {x.label}
                </dt>
                <dd className={x.id === "debt" && x.value > 0 ? s.down : undefined}>
                  <NumberTicker value={x.value} unit={false} />
                </dd>
              </div>
            ))}
          </dl>
          <div className={s.facts}>
            <div className={s.fact}>
              <span className={s.factLabel}>
                <LifebuoyIcon size={16} aria-hidden /> 緊急預備金
              </span>
              <strong className={s.factFig}>{m.efMonths === null ? "住家裡" : `${m.efMonths} 個月`}</strong>
              {m.efMonths === null ? null : (
                <span className={s.efMeter} aria-hidden>
                  {Array.from({ length: 6 }, (_, i) => (
                    <i key={i} data-on={m.efMonths !== null && m.efMonths >= i + 1 ? "1" : undefined} data-goal={i === 2 ? "1" : undefined} />
                  ))}
                </span>
              )}
              <span className={s.factNote}>
                {m.efMonths === null ? "出社會、自己付房租以後才要存" : m.efMonths >= 3 ? "存滿三個月了，可以開始想投資" : "存滿三個月，就能開始投資"}
              </span>
            </div>
            <button type="button" className={s.fact} onClick={() => setCredit(true)}>
              <span className={s.factLabel}>
                <IdentificationCardIcon size={16} aria-hidden /> 信用紀錄
              </span>
              <strong className={s.factFig}>{m.credit.cards === 0 && m.credit.studentLoan === 0 ? "還沒有" : "有紀錄"}</strong>
              <span className={s.factNote}>{m.credit.cards === 0 && m.credit.studentLoan === 0 ? "辦卡或借學貸以後才開始記" : m.credit.summary}</span>
              <span className={s.factMore}>
                看報告 <CaretRightIcon size={14} weight="bold" aria-hidden />
              </span>
            </button>
          </div>
        </div>

      </aside>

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
              <span className={`${s.num} ${v.recap.netWorthEnd >= v.recap.netWorthStart ? s.up : s.down}`}>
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
          title="存下這個人生，下次接著過"
          lead="建一個帳號，角色、學校和這兩個月的每個選擇都會跟著你。沒有存的話，只留在這台裝置上。"
          onDismiss={() => setMoment(null)}
          actions={
            <div className={s.choices}>
              <TapLink tone="go" block href="/signup?next=/life" icon={ArrowRightIcon}>
                建立帳號，繼續過
              </TapLink>
              <TapButton block onClick={() => setMoment(null)}>
                先不要
              </TapButton>
            </div>
          }
        />
      ) : null}

      <LifeTour
        steps={tourSteps(v)}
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

/** The five skills as a pentagon: one axis each (賺 at the top, then clockwise), rings at a quarter steps, the shape is the parts done. */
function SkillRadar({ skills }: { skills: { id: Skill; label: string; f: number }[] }) {
  const R = 78;
  const pt = (i: number, r: number) => {
    const a = (-90 + i * 72) * (Math.PI / 180);
    return [Math.round(Math.cos(a) * r * 10) / 10, Math.round(Math.sin(a) * r * 10) / 10] as const;
  };
  const ring = (r: number) => skills.map((_, i) => pt(i, R * r).join(",")).join(" ");
  const shape = skills.map((k, i) => pt(i, R * Math.max(0.2, k.f)).join(",")).join(" ");
  return (
    <svg className={s.radar} viewBox="-112 -104 224 212" aria-hidden>
      {[1, 0.75, 0.5, 0.25].map((r) => (
        <polygon key={r} className={s.radarRing} points={ring(r)} />
      ))}
      {skills.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} className={s.radarAxis} x1="0" y1="0" x2={x} y2={y} />;
      })}
      <polygon className={s.radarShape} points={shape} />
      {skills.map((k, i) => {
        const [x, y] = pt(i, R * Math.max(0.2, k.f));
        return <circle key={k.id} className={s.radarDot} data-skill={k.id} cx={x} cy={y} r="4" />;
      })}
      {skills.map((k, i) => {
        const [x, y] = pt(i, R + 17);
        return (
          <text key={k.id} className={s.radarLabel} x={x} y={y} textAnchor="middle" dominantBaseline="central">
            {k.label}
          </text>
        );
      })}
    </svg>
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

/** Phase C: the waiting part, offered under the month's step while the month goes on. */
function OfferBlock({ offer, busy, onRecap }: { offer: NonNullable<LifeView["offer"]>; busy: boolean; onRecap: (key: string) => void }) {
  return (
    <div className={s.offer} style={{ "--offer": offer.color } as React.CSSProperties}>
      <p className={s.offerKick}>{offer.recap ? `${offer.from} · 你在課程學過這段` : `${offer.from} · 剛剛發生的事`}</p>
      <p className={s.offerTitle}>{offer.moment}</p>
      <OfferText offer={offer} />
      {offer.holdsSoon ? <p className={s.offerSoon}>這個月結束前，先把這段過完。</p> : null}
      {offer.recap ? (
        <TapButton small disabled={busy} icon={ArrowRightIcon} onClick={() => onRecap(offer.key)}>
          繼續
        </TapButton>
      ) : (
        <TapLink small href={offer.href} icon={ArrowRightIcon}>
          搞懂剛剛發生什麼
        </TapLink>
      )}
    </div>
  );
}
