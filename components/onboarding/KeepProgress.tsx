"use client";

import Link from "next/link";
import { useState } from "react";
import { LearnCard } from "@/components/LearnCard";
import { signupError } from "@/components/SignupForm";
import { emitSessionChange } from "@/lib/sessionEvents";
import k from "./keepProgress.module.css";

/**
 * 留住你的進度 (rebuild Phase 2, onboarding step 4): the first ask to sign
 * up, after a guest's second finished game or the end of their months in
 * the life. One field: 暱稱. It posts to the same /api/signup the sign-up
 * page uses, then shows the code once, as that page does.
 *
 * `bare`: no heading of its own (the card around it has one).
 * `next`: where the button after the code goes; the server checks it.
 */
export function KeepProgress({
  next,
  defaultName = "",
  bare = false,
  onDecline,
}: {
  next: string;
  defaultName?: string;
  bare?: boolean;
  onDecline?: () => void;
}) {
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError("請填一個暱稱。");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(signupError(data?.error));
        return;
      }
      setCode(data.access_code as string);
      emitSessionChange();
    } catch {
      setError("網路連線出了問題，請再試一次。");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (code) {
    return (
      <div className={k.box} aria-live="polite">
        <h2 className={k.title}>這是你的專屬代碼</h2>
        <p className={k.lead}>把它記下來或拍照存好。換一台電腦或手機時，用它就能找回你的進度。沒有它就無法復原。</p>
        <div className={k.code}>
          <span className={k.codeText}>{code}</span>
          <button type="button" onClick={copy} className={k.quiet}>
            {copied ? "已複製" : "複製"}
          </button>
        </div>
        <LearnCard name={name.trim()} code={code} />
        {/* A full load: the next page reads the new session on the server. */}
        <a href={next} className={k.go}>
          繼續玩
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={create} className={bare ? k.bare : k.box} noValidate>
      {bare ? null : (
        <>
          <h2 className={k.title}>留住你的進度</h2>
          <p className={k.lead}>取一個暱稱就好。之後換手機或電腦，也能接著玩。</p>
        </>
      )}
      <label htmlFor="keep-name" className={k.label}>
        暱稱
      </label>
      <input
        id="keep-name"
        name="name"
        type="text"
        required
        maxLength={40}
        autoComplete="off"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={k.input}
        placeholder="例如：小明"
      />
      <p className={k.note}>不收真實姓名、電話或金融帳號。未滿 18 歲請讓家長或老師知道你在使用。</p>
      {error ? (
        <p className={k.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={k.actions}>
        <button type="submit" disabled={busy} className={k.go}>
          {busy ? "建立中…" : "建立帳號"}
        </button>
        {onDecline ? (
          <button type="button" onClick={onDecline} className={k.quiet}>
            先不要
          </button>
        ) : null}
      </div>
      <p className={k.legal}>
        建立帳號即代表您同意
        <Link href="/terms">《服務條款》</Link>與<Link href="/privacy">《隱私權政策》</Link>
      </p>
    </form>
  );
}
