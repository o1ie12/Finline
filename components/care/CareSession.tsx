"use client";

/**
 * The care session on a player's phone (docs/care-pilot.md 4.2 to 4.5):
 * code, nickname, five questions, four games, the same five questions, the
 * result. One action per screen, the next action at the bottom. The step is
 * kept on the server and the player id in this tab (sessionStorage), so a
 * refresh lands on the same step; a closed tab comes back through the
 * device's cookie or by joining again with the same nickname.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { firstMonth, monthSummary } from "@/lib/care/firstMonth";
import { careSlip, SLIP_COMPANY } from "@/lib/care/payslip";
import { ASK, BETWEEN, COPY, HELP, endScore } from "@/lib/care/copy";
import {
  CHECK_COUNT,
  GAME_STEPS,
  LEASE_BAD,
  NICKNAME_MAX,
  NO_ANSWER,
  STEPS,
  checkQuestions,
  fraudCards,
  leaseClauses,
  nt,
  signedNT,
  type Audience,
  type CareStep,
  type GameStep,
} from "@/lib/care/session";
import s from "./care.module.css";

interface Player {
  playerId: string;
  nickname: string;
  audience: Audience;
  step: CareStep;
  preRight: number | null;
  postRight: number | null;
  total: number;
  ended: boolean;
}

const KEY = "finline:care";
const answersKey = (round: "pre" | "post") => `${KEY}:${round}`;

function stored<T>(key: string): T | null {
  try {
    const v = sessionStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function store(key: string, v: unknown) {
  try {
    if (v === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* private mode: the server still has the step */
  }
}

async function post<T>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; status: number; message?: string; error?: string }> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, message: data.message, error: data.error };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, message: COPY.offline };
  }
}

// --- frame -------------------------------------------------------------------

function Frame({ step, top, children, bottom }: { step?: CareStep; top?: React.ReactNode; children: React.ReactNode; bottom?: React.ReactNode }) {
  const game = step ? (GAME_STEPS as readonly string[]).indexOf(step) : -1;
  return (
    <div className={s.screen}>
      <div className={s.top}>
        {game >= 0 ? (
          <div className={s.progressRow}>
            <div className={s.track} role="progressbar" aria-valuemin={0} aria-valuemax={GAME_STEPS.length} aria-valuenow={game + 1} aria-label="進度">
              <div className={s.fill} style={{ width: `${((game + 1) / GAME_STEPS.length) * 100}%` }} />
            </div>
            <span>
              {game + 1} / {GAME_STEPS.length}
            </span>
          </div>
        ) : (
          top
        )}
      </div>
      <main id="content" className={s.body}>
        {children}
      </main>
      {bottom ? <div className={s.bottom}>{bottom}</div> : null}
    </div>
  );
}

function Help({ step, playerId, text }: { step: CareStep; playerId: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={s.help}
        aria-expanded={open}
        onClick={() => {
          if (!open) void post("/api/care/help", { playerId, step });
          setOpen(!open);
        }}
      >
        {COPY.helpLink}
      </button>
      {open ? <p className={s.helpText}>{text}</p> : null}
    </>
  );
}

// --- join ----------------------------------------------------------------------

function Join({ onJoined }: { onJoined: (p: Player, code: string) => void }) {
  const [code, setCode] = useState("");
  const [codeOk, setCodeOk] = useState(false);
  const [nick, setNick] = useState("");
  const [taken, setTaken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function checkCode() {
    setBusy(true);
    setError(null);
    const r = await post<{ ok: true }>("/api/care/join", { code, check: true });
    setBusy(false);
    if (r.ok) setCodeOk(true);
    else setError(r.error === "room_not_found" ? "找不到這個代碼，再看一次。" : (r.message ?? COPY.offline));
  }

  async function join(resume = false) {
    setBusy(true);
    setError(null);
    const r = await post<Player>("/api/care/join", { code, nickname: nick, resume });
    setBusy(false);
    if (r.ok) return onJoined(r.data, code);
    if (r.error === "nickname_taken") return setTaken(true);
    setError(r.message ?? COPY.offline);
  }

  if (!codeOk) {
    return (
      <Frame
        bottom={
          <button type="button" className={s.primary} disabled={busy || code.replace(/\s/g, "").length !== 6} onClick={checkCode}>
            {COPY.next}
          </button>
        }
      >
        <h1 className={s.title}>{COPY.joinTitle}</h1>
        <div>
          <label className={s.label} htmlFor="care-code">
            {COPY.codeLabel}
          </label>
          <input
            id="care-code"
            className={`${s.input} ${s.code}`}
            value={code}
            maxLength={8}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && code.replace(/\s/g, "").length === 6 && void checkCode()}
          />
        </div>
        <p className={s.muted}>{COPY.joinHint}</p>
        {error ? (
          <p className={s.error} role="alert">
            {error}
          </p>
        ) : null}
      </Frame>
    );
  }

  if (taken) {
    return (
      <Frame
        bottom={
          <>
            <button type="button" className={s.primary} disabled={busy} onClick={() => join(true)}>
              {COPY.itsMe}
            </button>
            <button
              type="button"
              className={s.secondary}
              onClick={() => {
                setTaken(false);
                setNick("");
              }}
            >
              {COPY.another}
            </button>
          </>
        }
      >
        <h1 className={s.title}>這個暱稱已經有人用了。是你嗎？</h1>
        <p className={s.muted}>{nick}</p>
      </Frame>
    );
  }

  return (
    <Frame
      bottom={
        <button type="button" className={s.primary} disabled={busy || !nick.trim()} onClick={() => join()}>
          {COPY.start}
        </button>
      }
    >
      <h1 className={s.title}>{COPY.nickTitle}</h1>
      <div>
        <label className={s.label} htmlFor="care-nick">
          {COPY.nickLabel}
        </label>
        <input
          id="care-nick"
          className={s.input}
          value={nick}
          maxLength={NICKNAME_MAX * 2}
          autoComplete="off"
          aria-describedby="care-nick-hint"
          onChange={(e) => setNick(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && nick.trim() && void join()}
        />
        <p id="care-nick-hint" className={s.muted} style={{ marginTop: 6 }}>
          {COPY.nickHint}
        </p>
      </div>
      {error ? (
        <p className={s.error} role="alert">
          {error}
        </p>
      ) : null}
    </Frame>
  );
}

// --- before and after ----------------------------------------------------------

function Check({ round, player, onDone }: { round: "pre" | "post"; player: Player; onDone: (answers: number[]) => void }) {
  const qs = useMemo(() => checkQuestions(player.audience), [player.audience]);
  const [answers, setAnswers] = useState<number[]>(() => stored<number[]>(answersKey(round)) ?? []);
  const [shown, setShown] = useState<number | null>(null);
  const i = Math.min(answers.length, CHECK_COUNT - 1);
  const q = qs[i];

  function pick(a: number) {
    if (round === "post") return setShown(a);
    commit(a);
  }
  function commit(a: number) {
    const next = [...answers, a];
    setShown(null);
    store(answersKey(round), next);
    if (next.length >= CHECK_COUNT) onDone(next);
    else setAnswers(next);
  }

  const top = (
    <div className={s.progressRow}>
      <span>{COPY.checkKicker(round, i + 1, CHECK_COUNT)}</span>
    </div>
  );

  if (shown !== null) {
    const right = shown === q.answer;
    return (
      <Frame top={top} bottom={<button type="button" className={s.primary} onClick={() => commit(shown)}>{COPY.goOn}</button>}>
        <p className={s.kicker}>{q.q}</p>
        <p className={s.title} role="status">
          {right ? "答對了。" : COPY.answerIs(q.options[q.answer])}
        </p>
        <p className={s.text}>{q.explain}</p>
      </Frame>
    );
  }

  return (
    <Frame top={top}>
      <h1 className={s.title}>{q.q}</h1>
      <div className={s.choices}>
        {q.options.map((o, k) => (
          <button key={k} type="button" className={s.choice} onClick={() => pick(k)}>
            {o}
          </button>
        ))}
        <button type="button" className={s.secondary} onClick={() => pick(NO_ANSWER)}>
          {COPY.dontKnow}
        </button>
      </div>
      {round === "pre" ? <Help step="pre" playerId={player.playerId} text={HELP.pre} /> : <Help step="post" playerId={player.playerId} text={HELP.post} />}
    </Frame>
  );
}

// --- the games ----------------------------------------------------------------------

function Fraud({ player, onDone }: { player: Player; onDone: () => void }) {
  const cards = useMemo(() => fraudCards(player.audience), [player.audience]);
  const [i, setI] = useState(0);
  const [said, setSaid] = useState<boolean | null>(null);
  const card = cards[i];

  if (said !== null) {
    const right = said === card.isScam;
    const last = i === cards.length - 1;
    return (
      <Frame
        step="fraud"
        bottom={
          <button
            type="button"
            className={s.primary}
            onClick={() => {
              setSaid(null);
              if (last) onDone();
              else setI(i + 1);
            }}
          >
            {COPY.goOn}
          </button>
        }
      >
        <p className={s.kicker}>{card.sender}</p>
        <p className={s.title} role="status">
          {right ? (card.isScam ? COPY.rightScam : COPY.rightNormal) : card.isScam ? COPY.wrongScam : COPY.wrongNormal}
        </p>
        <p className={s.text}>{card.explain}</p>
        {card.isScam && !said && card.consequence ? <p className={s.outcome}>{card.consequence}</p> : null}
      </Frame>
    );
  }

  return (
    <Frame
      step="fraud"
      bottom={
        <>
          <button type="button" className={s.primary} onClick={() => setSaid(true)}>
            {COPY.scam}
          </button>
          <button type="button" className={s.secondary} onClick={() => setSaid(false)}>
            {COPY.normal}
          </button>
        </>
      }
    >
      <p className={s.kicker}>
        訊息 {i + 1} / {cards.length}
      </p>
      <h1 className={s.title}>{ASK.fraud}</h1>
      <div className={s.message}>
        <span className={s.sender}>{card.sender}</span>
        <p className={s.bubble}>{card.text}</p>
      </div>
      <Help step="fraud" playerId={player.playerId} text={HELP.fraud} />
    </Frame>
  );
}

function Slip({ player, onDone }: { player: Player; onDone: () => void }) {
  const slip = useMemo(() => careSlip(), []);
  const [guess, setGuess] = useState<number | null>(null);

  if (guess !== null) {
    return (
      <Frame step="payslip" bottom={<button type="button" className={s.primary} onClick={onDone}>{COPY.goOn}</button>}>
        <p className={s.title} role="status">
          {guess === slip.net ? "對，就是這個數字。" : `真的進帳是 ${nt(slip.net)}。`}
        </p>
        <p className={s.text}>{slip.result}</p>
        <div className={s.doc}>
          <h2 className={s.docTitle}>薪資單</h2>
          <p className={s.muted}>
            {SLIP_COMPANY}・{slip.month}
          </p>
          <table className={s.table}>
            <tbody>
              <tr>
                <td>本薪</td>
                <td className={s.num}>{nt(slip.gross)}</td>
              </tr>
              <tr>
                <td>勞保自付</td>
                <td className={s.num}>{signedNT(-slip.labor)}</td>
              </tr>
              <tr>
                <td>健保自付</td>
                <td className={s.num}>{signedNT(-slip.health)}</td>
              </tr>
              <tr>
                <th>實發金額</th>
                <th className={s.num}>{nt(slip.net)}</th>
              </tr>
            </tbody>
          </table>
        </div>
      </Frame>
    );
  }

  return (
    <Frame step="payslip">
      <p className={s.kicker}>第一份全職工作，月薪是基本工資</p>
      <p className={s.big}>{nt(slip.gross)}</p>
      <h1 className={s.title}>{ASK.payslip}</h1>
      <div className={s.choices}>
        {slip.choices.map((c) => (
          <button key={c} type="button" className={s.choice} onClick={() => setGuess(c)}>
            <span className={s.money}>{nt(c)}</span>
          </button>
        ))}
      </div>
      <Help step="payslip" playerId={player.playerId} text={HELP.payslip} />
    </Frame>
  );
}

function Lease({ player, onDone }: { player: Player; onDone: () => void }) {
  const clauses = useMemo(() => leaseClauses(), []);
  const [picked, setPicked] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const bad = clauses.find((c) => c.id === LEASE_BAD)!;

  if (answered) {
    return (
      <Frame step="lease" bottom={<button type="button" className={s.primary} onClick={onDone}>{COPY.goOn}</button>}>
        <p className={s.title} role="status">
          {picked === LEASE_BAD ? "對，是第 " + bad.number + " 條。" : `是第 ${bad.number} 條。`}
        </p>
        <p className={s.bubble}>{bad.text}</p>
        <p className={s.text}>{bad.explain}</p>
      </Frame>
    );
  }

  return (
    <Frame
      step="lease"
      bottom={
        <button type="button" className={s.primary} disabled={!picked} onClick={() => setAnswered(true)}>
          就是這一條
        </button>
      }
    >
      <h1 className={s.title}>{ASK.lease}</h1>
      <div className={s.doc}>
        <p className={s.docTitle}>住宅租賃契約（節錄）</p>
        {clauses.map((c, k) => (
          <button key={c.id} type="button" className={s.clause} aria-pressed={picked === c.id} onClick={() => setPicked(c.id)}>
            <span className={s.clauseNo}>第 {k + 1} 條</span>
            <span>{c.text}</span>
          </button>
        ))}
      </div>
      <Help step="lease" playerId={player.playerId} text={HELP.lease} />
    </Frame>
  );
}

function Month({ player, onDone }: { player: Player; onDone: () => void }) {
  const screens = useMemo(() => firstMonth(player.audience), [player.audience]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<"pay" | "card" | "result" | "sum">("pay");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const sc = screens[i];
  const cardId = i === 0 ? "phonePlan" : "partTimeOffer";

  if (phase === "sum") {
    return (
      <Frame step="month" bottom={<button type="button" className={s.primary} onClick={onDone}>{COPY.goOn}</button>}>
        <p className={s.title} role="status">
          {monthSummary(choices).text}
        </p>
      </Frame>
    );
  }

  if (phase === "pay") {
    return (
      <Frame step="month" bottom={<button type="button" className={s.primary} onClick={() => setPhase("card")}>{COPY.goOn}</button>}>
        <p className={s.kicker}>第 {i + 1} 個月</p>
        <p className={s.title}>{sc.payday}</p>
        <Help step="month" playerId={player.playerId} text={HELP.month} />
      </Frame>
    );
  }

  if (phase === "result") {
    const c = sc.choices.find((x) => x.id === choices[cardId])!;
    return (
      <Frame
        step="month"
        bottom={
          <button
            type="button"
            className={s.primary}
            onClick={() => {
              if (i < screens.length - 1) {
                setI(i + 1);
                setPhase("pay");
              } else setPhase("sum");
            }}
          >
            {COPY.goOn}
          </button>
        }
      >
        <p className={s.kicker}>{c.label}</p>
        <p className={s.title} role="status">
          {c.result}
        </p>
      </Frame>
    );
  }

  return (
    <Frame step="month">
      <p className={s.kicker}>{sc.from ?? sc.title}</p>
      <div className={s.message}>
        <p className={s.bubble}>{sc.body}</p>
      </div>
      <div className={s.choices}>
        {sc.choices.map((c) => (
          <button
            key={c.id}
            type="button"
            className={s.choice}
            onClick={() => {
              setChoices({ ...choices, [cardId]: c.id });
              setPhase("result");
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <Help step="month" playerId={player.playerId} text={HELP.month} />
    </Frame>
  );
}

function Between({ step, onNext, busy }: { step: GameStep; onNext: () => void; busy: boolean }) {
  return (
    <Frame
      step={step}
      bottom={
        <button type="button" className={s.primary} disabled={busy} onClick={onNext}>
          {COPY.nextGame}
        </button>
      }
    >
      <p className={s.title}>{BETWEEN[step]}</p>
    </Frame>
  );
}

function End({ player }: { player: Player }) {
  return (
    <Frame>
      <h1 className={s.title}>{COPY.endTitle}</h1>
      <p className={s.big} style={{ fontSize: 28 }}>
        {endScore(player.preRight ?? 0, player.postRight ?? 0)}
      </p>
      <p className={s.text}>{COPY.endLine}</p>
    </Frame>
  );
}

// --- the session -----------------------------------------------------------------------

export default function CareSession() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [between, setBetween] = useState<GameStep | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = stored<{ playerId: string }>(KEY);
    void post<Player>("/api/care/me", { playerId: saved?.playerId ?? null }).then((r) => {
      if (r.ok) {
        setPlayer(r.data);
        store(KEY, { playerId: r.data.playerId });
      }
      setLoading(false);
    });
  }, []);

  const advance = useCallback(
    async (to: CareStep, answers?: number[]) => {
      if (!player) return;
      setBusy(true);
      setError(null);
      const r = await post<Player>("/api/care/progress", { playerId: player.playerId, step: to, answers });
      setBusy(false);
      if (!r.ok) return setError(r.message ?? COPY.offline);
      if (answers) store(answersKey(player.step === "pre" ? "pre" : "post"), null);
      setBetween(null);
      setPlayer(r.data);
      window.scrollTo(0, 0);
    },
    [player],
  );

  if (loading) {
    return (
      <Frame>
        <p className={s.muted} role="status">
          {COPY.loading}
        </p>
      </Frame>
    );
  }

  if (!player) {
    return (
      <Join
        onJoined={(p) => {
          store(KEY, { playerId: p.playerId });
          setPlayer(p);
        }}
      />
    );
  }

  const nextOf = (step: CareStep) => STEPS[STEPS.indexOf(step) + 1];
  const gameDone = (step: GameStep) => () => {
    setBetween(step);
    window.scrollTo(0, 0);
  };

  const body = (() => {
    if (between) return <Between step={between} busy={busy} onNext={() => void advance(nextOf(between))} />;
    switch (player.step) {
      case "pre":
        return <Check round="pre" player={player} onDone={(a) => void advance("fraud", a)} />;
      case "fraud":
        return <Fraud player={player} onDone={gameDone("fraud")} />;
      case "payslip":
        return <Slip player={player} onDone={gameDone("payslip")} />;
      case "lease":
        return <Lease player={player} onDone={gameDone("lease")} />;
      case "month":
        return <Month player={player} onDone={gameDone("month")} />;
      case "post":
        return <Check round="post" player={player} onDone={(a) => void advance("end", a)} />;
      default:
        return <End player={player} />;
    }
  })();

  return (
    <>
      {body}
      {error ? (
        <p className={s.error} role="alert" style={{ position: "fixed", left: 20, right: 20, bottom: 100 }}>
          {error}
        </p>
      ) : null}
    </>
  );
}
