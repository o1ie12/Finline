"use client";

import { useEffect, useState } from "react";
import { markSimRun } from "@/components/sims/simRunStore";
import type { OutcomeTitle } from "@/lib/outcomeTitle";

export interface SimRunResult<T> {
  runId: string;
  outcome: T;
  outcomeTitle: OutcomeTitle | null; // 錢途護照 stamp for this run
  pointsTotal: number;
  pointsAwarded: number; // 0 on a replay — points are only ever awarded once per line
}

export interface SimRunOptions<TOutcome> {
  /**
   * Guest mode (user-flow spec B1): score the payload in the browser and
   * POST nothing. The result has no run id, stamp or points, and nothing is
   * stored on the server.
   */
  guest?: (payload: Record<string, unknown>) => TOutcome;
}

/**
 * Shared submit/loading/error/result state for a simulation. POSTs the payload
 * (with line_slug) to /api/simulation and exposes the run id + outcome, plus
 * the 錢途護照 points/stamp data the same call already returns.
 */
export function useSimRun<TOutcome>(lineSlug: string, options: SimRunOptions<TOutcome> = {}) {
  const { guest } = options;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SimRunResult<TOutcome> | null>(null);

  // A3.9: what follows the simulation on the page waits for a finished run.
  useEffect(() => () => markSimRun(lineSlug, false), [lineSlug]);

  async function submit(payload: Record<string, unknown>) {
    if (submitting) return;
    setError(null);
    if (guest) {
      setResult({ runId: "", outcome: guest(payload), outcomeTitle: null, pointsTotal: 0, pointsAwarded: 0 });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ line_slug: lineSlug, ...payload }),
      });
      if (res.status === 401) {
        setError("請先建立帳號或輸入代碼，才能儲存模擬結果。");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.run_id) {
        setError("計算時發生問題，請再試一次。");
        return;
      }
      setResult({
        runId: data.run_id,
        outcome: data.outcome as TOutcome,
        outcomeTitle: data.outcome_title ?? null,
        pointsTotal: data.points_total ?? 0,
        pointsAwarded: data.points_awarded ?? 0,
      });
      markSimRun(lineSlug, true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("網路連線出了問題，請再試一次。");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setResult(null);
    setError(null);
    markSimRun(lineSlug, false);
  }

  return { submitting, error, result, submit, reset };
}
