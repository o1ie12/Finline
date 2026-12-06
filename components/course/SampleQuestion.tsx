"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { renderMaterial } from "@/components/documents";
import { Icon } from "@/components/ui/icons";
import type { SampleQuestion as Sample, SampleResult } from "@/lib/coursePreview";
import { jobGroups } from "@/lib/jobGroups";
import k from "./kit.module.css";
import s from "./sample.module.css";
import { Dock, Roll } from "@/components/ui/Roll";

/**
 * 試做一題 (2026-11-12): one real question from the course, on the course
 * page, before signing up. The document on the left, the question on the
 * right; the answer comes back from POST /api/preview after you choose, the
 * way a station answers. Nothing is stored.
 */
export function SampleQuestion({ q, signedIn, startHref }: { q: Sample; signedIn: boolean; startHref: string }) {
  const uid = useId();
  const [option, setOption] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<SampleResult | null>(null);
  const reasons = (q.step.reasons?.length ?? 0) >= 2 ? q.step.reasons! : null;
  const ready = Boolean(option && (!reasons || reason));
  const full = result !== null && result.credit >= 1;

  async function check() {
    if (!ready || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch("/api/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: q.slug, option, reason: reason ?? undefined }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setResult((await res.json()) as SampleResult);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const mark = (id: string, correct: string | null, chosen: string | null) =>
    result ? (id === correct ? "right" : id === chosen ? "wrong" : undefined) : undefined;

  const groups = jobGroups(q.materials);
  const jobs = groups.length >= 2;

  return (
    <div className={s.wrap}>
    <div className={s.sample} data-has-doc={q.materials.length > 0 && !jobs ? "" : undefined} data-jobs={jobs || undefined}>
      {jobs ? (
        <Jobs groups={groups} uid={uid} />
      ) : q.materials.length > 0 ? (
        <div className={s.desk} aria-label="這一題要讀的文件">
          <div className={s.stack}>
            {q.materials.map((m, i) => (
              <div key={i} className={s.paper}>
                {renderMaterial(m, { headingLevel: 4 })}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div className={s.ask}>
        <p className={s.from}>
          <b>{q.from.name}</b>
          {q.from.role}
          <small>名稱皆為虛構</small>
        </p>
        <p className={s.message}>{q.message}</p>
        <fieldset className={s.group} disabled={result !== null}>
          <legend className={s.prompt}>{q.step.prompt}</legend>
          {q.step.options.map((o) => (
            <label key={o.id} className={s.opt} data-mark={mark(o.id, result?.correct ?? null, option)}>
              <input type="radio" name={`${uid}-o`} value={o.id} checked={option === o.id} onChange={() => setOption(o.id)} />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
        {reasons ? (
          <fieldset className={s.group} disabled={result !== null}>
            <legend className={s.sub}>為什麼？選一個理由</legend>
            {reasons.map((r) => (
              <label key={r.id} className={s.opt} data-mark={mark(r.id, result?.correctReason ?? null, reason)}>
                <input type="radio" name={`${uid}-r`} value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} />
                <span>{r.label}</span>
              </label>
            ))}
          </fieldset>
        ) : null}

        {result ? (
          <div className={s.result} data-full={full || undefined} role="status">
            <p className={s.verdict}>
              <Icon name={full ? "check" : "info"} size={18} />
              {full ? "答對了" : result.credit > 0 ? "對了一半" : "和建議答案不同"}
            </p>
            <p className={s.why}>{result.explanation}</p>
            <div className={s.next}>
              <Link href={startHref} className={k.go}>
                <Roll>{signedIn ? "做完整的單元" : "開始第一個單元，不用註冊"}</Roll>
                <Dock />
              </Link>
              <span>
                這是單元 {q.moduleIndex}「{q.moduleTitle}」裡的一題。
              </span>
            </div>
          </div>
        ) : (
          <div className={s.next}>
            <button type="button" className={k.go} onClick={check} aria-disabled={!ready || busy} data-off={!ready || busy || undefined}>
              <Roll>{busy ? "對答案中…" : "對答案"}</Roll>
            </button>
            <span role={failed ? "alert" : undefined}>{failed ? "沒有連上，請再按一次。" : ready ? "不用註冊，也不會留下紀錄。" : reasons ? "選一個答案和一個理由。" : "選一個答案。"}</span>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

const JOB_LETTERS = ["A", "B", "C", "D"];

/**
 * Two jobs' documents: on a phone, one job at a time behind 工作 A / 工作 B
 * tabs; where the card is wide, the jobs side by side and no tabs.
 */
function Jobs({ groups, uid }: { groups: Sample["materials"][]; uid: string }) {
  const [active, setActive] = useState(0);
  return (
    <div className={s.jobs}>
      <div className={s.jobTabs} role="tablist" aria-label="兩份工作的文件">
        {groups.map((_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            id={`${uid}-tab-${i}`}
            aria-controls={`${uid}-job-${i}`}
            aria-selected={active === i}
            tabIndex={active === i ? 0 : -1}
            className={s.jobTab}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const next = (i + (e.key === "ArrowRight" ? 1 : groups.length - 1)) % groups.length;
              setActive(next);
              document.getElementById(`${uid}-tab-${next}`)?.focus();
            }}
          >
            工作 {JOB_LETTERS[i] ?? i + 1}
          </button>
        ))}
      </div>
      <div className={s.jobGrid}>
        {groups.map((g, i) => (
          <section
            key={i}
            id={`${uid}-job-${i}`}
            role="tabpanel"
            aria-labelledby={`${uid}-tab-${i}`}
            aria-label={`工作 ${JOB_LETTERS[i] ?? i + 1} 的文件`}
            className={s.job}
            data-active={active === i || undefined}
          >
            <p className={s.jobName}>工作 {JOB_LETTERS[i] ?? i + 1}</p>
            {g.map((m, j) => (
              <div key={j} className={s.paper}>
                {renderMaterial(m, { headingLevel: 4 })}
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
