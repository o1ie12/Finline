"use client";

/**
 * A 人生 chapter part (Phase 3): the life moment, a few quick questions
 * before (the line's pre-test, part 1), the line's own station, and the same
 * questions after (post-test, last part). The browser sends the chosen
 * options; the server scores them and writes line_tests.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ChapterInfo } from "@/lib/lifeGame/lifeServer";
import { TapButton, TapLink } from "./ui/TapButton";
import { ArrowLeftIcon, ArrowRightIcon, BookOpenIcon, CheckCircleIcon, PlayIcon } from "./ui/icons";
import s from "./home.module.css";

interface Q {
  id: string;
  q: string;
  options: string[];
}
interface Reveal {
  id: string;
  answer: number;
  explain?: string;
}

export function LifeChapter(props: {
  chapterKey: string;
  info: ChapterInfo;
  name: string;
  color: string;
  partsTotal: number;
  stationName: string;
  stationHref: string;
  courseHref: string;
  questions: Q[];
  hidden: boolean;
  /** Phase C: the unit's one-line lesson, for the recap when it was already done in 課程. */
  lesson: string;
}) {
  const { info } = props;
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [reveal, setReveal] = useState<Reveal[] | null>(null);
  const [score, setScore] = useState<{ score: number; total: number } | null>(null);
  const [phase, setPhase] = useState<"intro" | "done">(info.status === "done" ? "done" : "intro");
  const [preDone, setPreDone] = useState(!info.needsPre);
  const [chapterDone, setChapterDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const asking = (info.needsPre && !preDone) || (info.stationDone && info.needsPost && phase !== "done");
  const allAnswered = props.questions.every((q) => answers[q.id] !== undefined);
  const next = useRef<HTMLDivElement>(null);

  // After the first guesses, the score and the next step sit below the explanations: bring them up.
  useEffect(() => {
    if (!reveal || !next.current) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    next.current.scrollIntoView({ block: "end", behavior: still ? "auto" : "smooth" });
  }, [reveal]);

  async function post(body: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/life/chapter/${encodeURIComponent(props.chapterKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error === "station_not_done" ? "這一站還沒完成。" : "沒有存到，再試一次。");
        return null;
      }
      return data as { score: { score: number; total: number } | null; reveal: Reveal[] | null; chapterDone: boolean };
    } catch {
      setError("連不上，檢查網路再試一次。");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function submitPre() {
    const d = await post({ step: "pre", answers });
    if (!d) return;
    setScore(d.score);
    setReveal(d.reveal);
  }

  async function startStation() {
    const d = await post({ step: "start" });
    if (d) router.push(props.stationHref);
  }

  async function finish() {
    const d = await post({ step: "finish", answers: info.needsPost ? answers : undefined });
    if (!d) return;
    setScore(d.score);
    setReveal(d.reveal);
    setChapterDone(d.chapterDone);
    setPhase("done");
  }

  const style = { "--line": props.color } as React.CSSProperties;
  const kicker = `${props.name} · 第 ${info.part.part} / ${props.partsTotal} 段`;

  // Phase C: the unit was done in 課程 before this moment came: a recap, not the unit again.
  if (phase === "intro" && info.status === "open" && info.stationDone) {
    return (
      <div className={s.body} style={style}>
        <div className={s.card}>
          <Link className={s.backLink} href="/life">
            <ArrowLeftIcon size={16} aria-hidden /> 回到人生
          </Link>
          <span className={s.strip} aria-hidden />
          <p className={s.kicker}>{kicker} · 你在課程學過這段</p>
          <h1 className={s.stepTitle}>{info.part.moment}</h1>
          <p className={s.lead}>{props.lesson}</p>
          {error ? <p className={s.error}>{error}</p> : null}
          <TapButton
            tone="go"
            block
            icon={ArrowRightIcon}
            disabled={busy}
            onClick={async () => {
              const d = await post({ step: "recap" });
              if (!d) return;
              setChapterDone(d.chapterDone);
              setPhase("done");
            }}
          >
            繼續
          </TapButton>
        </div>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className={s.body} style={style}>
        <div className={s.card}>
          <Link className={s.backLink} href="/life">
          <ArrowLeftIcon size={16} aria-hidden /> 回到人生
        </Link>
        <span className={s.strip} aria-hidden />
          <p className={s.kicker}>{kicker}</p>
          <h1 className={s.stepTitle}>
            <CheckCircleIcon size={26} weight="fill" aria-hidden /> 這一段完成了
          </h1>
          {score ? (
            <p className={s.lead}>
              同樣的問題，這次答對 {score.score} / {score.total} 題。
            </p>
          ) : null}
          {reveal ? <Explanations questions={props.questions} reveal={reveal} answers={answers} /> : null}
          {chapterDone ? (
            <p className={s.lead}>{props.hidden ? "這些訊息你都看穿了。" : `${props.name}整條完成了。`}能力升級了一點。</p>
          ) : (
            <p className={s.lead}>這一章的下一段，故事走到那裡就會出現。</p>
          )}
          <TapButton
            tone="go"
            block
            icon={ArrowRightIcon}
            onClick={() => {
              router.push("/life");
              router.refresh();
            }}
          >
            回到人生
          </TapButton>
        </div>
      </div>
    );
  }

  return (
    <div className={`${s.body} ${s.wide} ${s.split}`} style={style}>
      <div className={`${s.card} ${s.aside}`}>
        <Link className={s.backLink} href="/life">
          <ArrowLeftIcon size={16} aria-hidden /> 回到人生
        </Link>
        <span className={s.strip} aria-hidden />
        <p className={s.kicker}>{kicker}</p>
        <h1 className={s.stepTitle}>{info.part.moment}</h1>
        <p className={s.lead}>{info.part.lead}</p>
        {!props.hidden ? (
          <Link className={s.link} href={props.courseHref}>
            <BookOpenIcon size={14} aria-hidden /> 看完整單元
          </Link>
        ) : null}
      </div>

      {asking ? (
        <div className={s.card}>
          <p className={s.kicker}>{info.needsPre && !preDone ? "先猜猜看" : "同樣的問題，再答一次"}</p>
          {info.needsPre && !preDone && !reveal ? <p className={s.muted}>猜錯沒關係，這不算分。玩完這一章會再問一次。</p> : null}
          {props.questions.map((q, qi) => {
            const r = reveal?.find((x) => x.id === q.id);
            return (
              <fieldset key={q.id} className={s.q} style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className={s.qText}>
                  {qi + 1}. {q.q}
                </legend>
                {q.options.map((o, i) => (
                  <TapButton
                    key={i}
                    block
                    className={s.opt}
                    aria-pressed={answers[q.id] === i}
                    disabled={!!reveal}
                    data-right={r && r.answer === i ? "1" : undefined}
                    data-wrong={r && answers[q.id] === i && r.answer !== i ? "1" : undefined}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: i }))}
                  >
                    {o}
                  </TapButton>
                ))}
                {r?.explain ? <p className={s.explain}>{r.explain}</p> : null}
              </fieldset>
            );
          })}
          {error ? <p className={s.error}>{error}</p> : null}
          {info.needsPre && !preDone ? (
            reveal ? (
              <div ref={next} className={s.card} style={{ padding: 0, boxShadow: "none" }}>
                {score ? <p className={s.lead}>答對 {score.score} / {score.total} 題。玩完這一章再答一次。</p> : null}
                <TapButton
                  tone="go"
                  block
                  icon={info.stationDone ? ArrowRightIcon : PlayIcon}
                  disabled={busy}
                  onClick={() => {
                    setPreDone(true);
                    setReveal(null);
                    setAnswers({});
                    if (!info.stationDone) void startStation();
                  }}
                >
                  {info.stationDone ? "繼續" : `開始：${props.stationName}`}
                </TapButton>
              </div>
            ) : (
              <TapButton tone="go" block disabled={!allAnswered || busy} onClick={submitPre}>
                送出
              </TapButton>
            )
          ) : (
            <TapButton tone="go" block disabled={!allAnswered || busy} onClick={finish}>
              送出，完成這一段
            </TapButton>
          )}
        </div>
      ) : info.stationDone ? (
        <div className={s.card}>
          <p className={s.lead}>{props.stationName}已經完成了。</p>
          {error ? <p className={s.error}>{error}</p> : null}
          <TapButton tone="go" block icon={CheckCircleIcon} disabled={busy} onClick={finish}>
            完成這一段
          </TapButton>
          <TapLink block href={props.stationHref}>
            再玩一次
          </TapLink>
        </div>
      ) : (
        <div className={s.card}>
          {error ? <p className={s.error}>{error}</p> : null}
          <TapButton tone="go" block icon={PlayIcon} disabled={busy} onClick={startStation}>
            開始：{props.stationName}
          </TapButton>
          <TapLink block href="/life">
            等一下再玩
          </TapLink>
        </div>
      )}
    </div>
  );
}

function Explanations({ questions, reveal, answers }: { questions: Q[]; reveal: Reveal[]; answers: Record<string, number> }) {
  return (
    <ol className={s.list}>
      {questions.map((q) => {
        const r = reveal.find((x) => x.id === q.id);
        if (!r) return null;
        const right = answers[q.id] === r.answer;
        return (
          <li key={q.id} className={s.explain}>
            <strong>{right ? "答對" : "答錯"}</strong>：{q.q}　答案是「{q.options[r.answer]}」。{r.explain ?? ""}
          </li>
        );
      })}
    </ol>
  );
}
