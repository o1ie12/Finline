"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicQuestion } from "@/lib/prePostQuestions";
import type { CSSProperties } from "react";
import { FloatCard } from "@/components/game/FloatCard";
import { PageHeader } from "@/components/page/Page";
import { PrimaryButton } from "@/components/game/PrimaryButton";
import { Icon } from "@/components/game/icons";
import "@/components/linePage/linePage.css";

type SaveState = "idle" | "saving" | "saved" | "no_session" | "post_taken" | "error";

interface Result {
  id: string;
  answer: number;
  explain?: string;
}
interface Outcome {
  score: number;
  total: number;
  /** The student's own pre on the same bank, or null. */
  before: number | null;
  results: Result[];
}

/**
 * A course's pre or post test. D4 (master fix Phase D): the page gets the
 * questions without answers or explanations. The server scores them; a pre
 * gets nothing back about itself, and a post gets the answers, why, and the
 * student's own before and after.
 */
export default function PrePostTest({
  lineSlug,
  lineName,
  phase,
  color,
  colorInk,
  questions,
  backHref,
}: {
  lineSlug: string;
  lineName: string;
  phase: "pre" | "post";
  color: string;
  colorInk: string;
  questions: PublicQuestion[];
  backHref: string;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === total;

  async function save() {
    setSaveState("saving");
    try {
      const res = await fetch("/api/line-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ line_slug: lineSlug, phase, answers }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return setSaveState("no_session");
      if (res.status === 409 && data.error === "post_taken") return setSaveState("post_taken");
      if (!res.ok) return setSaveState("error");
      if (phase === "post" && Array.isArray(data.results)) {
        setOutcome({ score: data.score, total: data.total, before: typeof data.before === "number" ? data.before : null, results: data.results });
        setSaveState(data.saved === false ? "no_session" : "saved");
        return;
      }
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!allAnswered || submitted) return;
    setSubmitted(true);
    void save();
  }

  const isPost = phase === "post";
  const eyebrow = isPost ? "後測" : "前測";
  const title = isPost
    ? `${lineName}後測：完成後，看看你進步了多少`
    : `${lineName}前測：開始前，先測一次自己現在懂多少`;

  return (
    <form
      onSubmit={handleSubmit}
      className="lp-col"
      aria-label={`${lineName}${eyebrow}`}
      style={{ "--line-color": color, "--line-ink": colorInk } as CSSProperties}
    >
      <PageHeader
        kicker={`${lineName} · ${eyebrow}`}
        title={title}
        intro={
          isPost
            ? `同樣的 ${total} 題，這次答對幾題不是重點，看見自己的進步幅度才是。送出後會看到每一題的答案和解析。`
            : "答錯完全沒關係，這只是幫你看見「現在的自己」。完成這門課後會再測一次，答案和解析那時一起看。"
        }
      />

      {questions.map((q, qi) => {
        const chosen = answers[q.id];
        const r = outcome?.results.find((x) => x.id === q.id);
        return (
          <fieldset key={q.id} className="g-card lp-q">
            {/* A native <legend> always renders straddling the <fieldset>'s
                border, no matter the padding: visually hidden here and
                replaced with a normal, fully-contained heading. */}
            <legend className="sr-only">{q.q}</legend>
            <p className="lp-q-text" aria-hidden="true">
              <span className="lp-q-num">{qi + 1}.</span>
              <span>{q.q}</span>
            </p>

            <div className="lp-options">
              {q.options.map((opt, oi) => {
                const selected = chosen === oi;
                const isCorrect = r ? oi === r.answer : false;
                let state = "";
                if (r) {
                  if (isCorrect) state = "lp-option--right";
                  else if (selected) state = "lp-option--wrong";
                  else state = "lp-option--dim";
                } else if (selected) {
                  state = "lp-option--picked";
                }

                return (
                  <label key={oi} className={`lp-option ${state}${submitted ? " lp-option--locked" : ""}`}>
                    <input
                      type="radio"
                      name={q.id}
                      value={oi}
                      checked={selected}
                      disabled={submitted}
                      onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                    />
                    <span className="lp-option-text">{opt}</span>
                    {r && isCorrect && (
                      <span className="lp-option-flag lp-option-flag--right">
                        <Icon name="check" size={14} />
                        正解
                      </span>
                    )}
                    {r && selected && !isCorrect && (
                      <span className="lp-option-flag lp-option-flag--wrong">
                        <Icon name="close" size={14} />
                        你的選擇
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {r && (
              <p className="lp-explain" role="note">
                <Icon name={chosen === r.answer ? "check" : "info"} size={16} />
                <span>
                  {chosen === r.answer ? "答對了。" : "重點："}
                  {r.explain}
                </span>
              </p>
            )}
          </fieldset>
        );
      })}

      {!submitted ? (
        <div className="lp-submit">
          <PrimaryButton type="submit" disabled={!allAnswered}>
            送出
          </PrimaryButton>
          <span className="lp-count" aria-live="polite">
            已作答 {answeredCount} / {total}
          </span>
        </div>
      ) : (
        <FloatCard as="section" strong title={isPost ? "結果" : "前測完成"}>
          {outcome ? (
            <>
              <p className="lp-score">
                <span className="g-hero-number">{outcome.score}</span>
                <span className="lp-score-of"> / {outcome.total}</span>
              </p>
              <p className="lp-lead">{progressLine(outcome)}</p>
            </>
          ) : !isPost && saveState === "saved" ? (
            <p className="lp-lead">記下來了。上完這門課再做一次後測，那時會一起看答案和你的進步。</p>
          ) : null}
          <p className="lp-caption" aria-live="polite">
            {saveState === "saving" && "儲存中…"}
            {saveState === "saved" && isPost && "已記錄。這是你自己的紀錄，只有你看得到。"}
            {saveState === "post_taken" && "你已經做過這門課的後測了，前測只在開始上課前做一次。"}
            {saveState === "no_session" && (
              <>
                {isPost ? "這次結果沒有存下來。" : "前測要登入才會記下來。"}
                <Link href="/signup" style={{ color: "var(--ink)", fontWeight: 500, textDecoration: "underline" }}>
                  建立帳號或輸入代碼
                </Link>
                。
              </>
            )}
            {saveState === "error" && "儲存時發生問題，再送一次看看。"}
          </p>
          <div className="lp-actions">
            <PrimaryButton href={backHref} line={{ color, colorInk }}>
              回到{lineName}
            </PrimaryButton>
          </div>
        </FloatCard>
      )}
    </form>
  );
}

/** D4: the student's own before and after, worded as progress. */
function progressLine({ score, before }: Outcome): string {
  if (before === null) return "這門課還沒有同一份題目的前測紀錄可以比較。";
  if (score > before) return `前測答對 ${before} 題，這次多懂了 ${score - before} 題。這門課的內容真的留下來了。`;
  if (score === before) return `跟前測一樣答對 ${before} 題，代表這些內容你本來就掌握得不錯。`;
  return `前測答對 ${before} 題。這次少了一點，看看上面的解析，再回頭看不熟的單元。`;
}
