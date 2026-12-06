"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { LearnCard } from "@/components/LearnCard";
import { Alert } from "@/components/ui/Alert";
import { CHANGE_CODE_ASK, CHANGE_CODE_COPY } from "@/lib/changeCode";
import s from "./resetGame.module.css";

/**
 * 換一組代碼 (master fix Phase G2). Asks first; then the new code shows here
 * once, with 存下我的學習卡. Every other device is signed out by the server.
 */
export function ChangeCode({ name }: { name: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const rowRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setAsking(false);
    window.setTimeout(() => rowRef.current?.focus(), 0);
  };

  async function change() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch("/api/account/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: "change" }) });
      const data = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
      if (!res.ok || !data.code) {
        close();
        setProblem(data.message ?? CHANGE_CODE_COPY.failed);
        return;
      }
      setAsking(false);
      setCode(data.code);
      router.refresh();
    } catch {
      close();
      setProblem(CHANGE_CODE_COPY.failed);
    } finally {
      setBusy(false);
    }
  }

  if (code) {
    return (
      <div role="status">
        <p className="text-sm text-ink-soft">{CHANGE_CODE_ASK.done}</p>
        <p className="money mt-2 text-2xl font-medium tracking-[0.2em]" aria-label={`新代碼 ${code.split("").join(" ")}`}>
          {code}
        </p>
        <LearnCard name={name} code={code} />
      </div>
    );
  }

  return (
    <>
      <button ref={rowRef} type="button" className={s.row} onClick={() => setAsking(true)} aria-haspopup="dialog">
        {CHANGE_CODE_ASK.button}
      </button>
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      {asking ? <Alert title={CHANGE_CODE_ASK.title} body={CHANGE_CODE_ASK.body} action={busy ? "換代碼中…" : CHANGE_CODE_ASK.confirm} onAction={() => void change()} onCancel={close} /> : null}
    </>
  );
}
