"use client";

/**
 * The 社工 view (docs/care-pilot.md 4.6): how many joined, how many reached
 * each step (every 10 seconds), round one against round two per question,
 * and where 這是什麼意思？ was tapped. Averages only, and none under five
 * players. No nickname is ever sent here.
 */
import { useCallback, useEffect, useState } from "react";
import { AUDIENCE_LABEL, MIN_FOR_AVERAGES, STEP_NAME, STEPS, type Audience, type SessionSummary } from "@/lib/care/session";
import { LABEL_KEY } from "./HostForm";
import s from "./care.module.css";

interface ViewData {
  code: string;
  audience: Audience;
  open: boolean;
  summary: SessionSummary;
}

const pct = (n: number | null) => (n === null ? "—" : `${n}%`);

export default function SessionView({ code }: { code: string }) {
  const [data, setData] = useState<ViewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/care/view?code=${encodeURIComponent(code)}`, { cache: "no-store" });
      if (r.status === 404) return setError("找不到這個場次，或它不是你開的。");
      if (r.status === 401) return setError("請先登入開場次的帳號。");
      if (!r.ok) return setError("暫時讀不到，10 秒後再試。");
      setError(null);
      setData(await r.json());
    } catch {
      setError("連不上，10 秒後再試。");
    }
  }, [code]);

  useEffect(() => {
    setLabel(localStorage.getItem(LABEL_KEY(code)) ?? "");
    void load();
    const id = window.setInterval(load, 10_000);
    return () => window.clearInterval(id);
  }, [code, load]);

  async function end() {
    await fetch("/api/care/end", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
    setConfirming(false);
    void load();
  }

  const sum = data?.summary;
  return (
    <div className={s.screen}>
      <main id="content" className={`${s.body} ${s.wide}`}>
        <p className={s.kicker}>
          場次 {code}
          {data ? `・${AUDIENCE_LABEL[data.audience]}` : ""}
          {label ? `・${label}` : ""}
          {data && !data.open ? "・已結束" : ""}
        </p>
        {error ? (
          <p className={s.error} role="alert">
            {error}
          </p>
        ) : null}
        {sum ? (
          <>
            <div className={s.stats} aria-live="polite">
              <div className={s.stat}>
                <p className={s.muted}>加入</p>
                <p className={s.statNum}>{sum.joined}</p>
              </div>
              <div className={s.stat}>
                <p className={s.muted}>做完</p>
                <p className={s.statNum}>{sum.reached.end}</p>
              </div>
              <div className={s.stat}>
                <p className={s.muted}>開始前平均答對</p>
                <p className={s.statNum}>{sum.preMean ?? "—"}</p>
              </div>
              <div className={s.stat}>
                <p className={s.muted}>結束前平均答對</p>
                <p className={s.statNum}>{sum.postMean ?? "—"}</p>
              </div>
            </div>

            <h2 className={s.legend}>每一步到了幾個人</h2>
            <table className={s.table}>
              <tbody>
                {STEPS.map((st) => (
                  <tr key={st}>
                    <td>{STEP_NAME[st]}</td>
                    <td className={s.num}>{sum.reached[st]}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2 className={s.legend}>每一題答對的比例</h2>
            {sum.averagesHidden ? <p className={s.muted}>少於 {MIN_FOR_AVERAGES} 人時不顯示平均，避免看得出是誰。</p> : null}
            <table className={s.table}>
              <thead>
                <tr>
                  <th>題目</th>
                  <th className={s.num}>開始前</th>
                  <th className={s.num}>結束前</th>
                </tr>
              </thead>
              <tbody>
                {sum.questions.map((q) => (
                  <tr key={q.q}>
                    <td>{q.q}</td>
                    <td className={s.num}>{pct(q.pre)}</td>
                    <td className={s.num}>{pct(q.post)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h2 className={s.legend}>「這是什麼意思？」被按的次數</h2>
            {sum.help.length ? (
              <table className={s.table}>
                <tbody>
                  {sum.help.map((h) => (
                    <tr key={h.step}>
                      <td>{STEP_NAME[h.step]}</td>
                      <td className={s.num}>{h.taps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className={s.muted}>還沒有人按。</p>
            )}

            {data?.open ? (
              confirming ? (
                <div className={s.choices}>
                  <p className={s.text}>結束之後就不能再加入，已經在做的人可以做完。</p>
                  <button type="button" className={s.primary} onClick={end}>
                    確定結束
                  </button>
                  <button type="button" className={s.secondary} onClick={() => setConfirming(false)}>
                    先不要
                  </button>
                </div>
              ) : (
                <button type="button" className={s.secondary} onClick={() => setConfirming(true)}>
                  結束場次
                </button>
              )
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
