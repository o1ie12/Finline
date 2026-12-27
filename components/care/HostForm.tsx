"use client";

/**
 * Opening a care session (docs/care-pilot.md 4.1): the playlist, the
 * audience and a label that stays on this device. Then the code, large, the
 * join address, and the way to the 社工 view. No QR code with the code in it.
 */
import { useEffect, useState } from "react";
import { AUDIENCE_LABEL, PLAYLISTS, type Audience } from "@/lib/care/session";
import s from "./care.module.css";

export const LABEL_KEY = (code: string) => `finline:care:label:${code}`;

export default function HostForm() {
  const [audience, setAudience] = useState<Audience | null>(null);
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<{ code: string; audience: Audience } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [host, setHost] = useState("");

  useEffect(() => setHost(window.location.host.replace(/^www\./, "")), []);

  async function open() {
    if (!audience) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/care/host", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audience, playlist: "first" }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) setError(data.message ?? "開不了場次，請再試一次。");
      else {
        if (label.trim()) localStorage.setItem(LABEL_KEY(data.code), label.trim().slice(0, 40));
        setMade(data);
      }
    } catch {
      setError("連不上，請再試一次。");
    }
    setBusy(false);
  }

  if (made) {
    return (
      <div className={s.screen}>
        <main id="content" className={`${s.body} ${s.wide}`}>
          <p className={s.kicker}>
            {PLAYLISTS.first}・{AUDIENCE_LABEL[made.audience]}
            {label.trim() ? `・${label.trim()}` : ""}
          </p>
          <p className={s.muted}>請大家打開</p>
          <p className={s.title}>{host}/s</p>
          <p className={s.muted}>輸入代碼</p>
          <p className={s.codeBig} aria-label={`代碼 ${made.code.split("").join(" ")}`}>
            {made.code}
          </p>
          <a className={s.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href={`/session/${made.code}/view`}>
            打開場次畫面
          </a>
        </main>
      </div>
    );
  }

  return (
    <div className={s.screen}>
      <main id="content" className={s.body}>
        <h1 className={s.title}>開一個場次</h1>
        <fieldset className={s.fieldset}>
          <legend className={s.legend}>內容</legend>
          <button type="button" className={s.choice} aria-pressed="true">
            {PLAYLISTS.first}
          </button>
        </fieldset>
        <fieldset className={s.fieldset}>
          <legend className={s.legend}>對象</legend>
          {(["default", "care"] as Audience[]).map((a) => (
            <button key={a} type="button" className={s.choice} aria-pressed={audience === a} onClick={() => setAudience(a)}>
              {AUDIENCE_LABEL[a]}
            </button>
          ))}
        </fieldset>
        <div>
          <label className={s.label} htmlFor="care-label">
            給自己看的名稱（選填，只存在這台裝置）
          </label>
          <input id="care-label" className={s.input} style={{ fontSize: 18 }} value={label} maxLength={40} autoComplete="off" onChange={(e) => setLabel(e.target.value)} />
          <p className={s.muted} style={{ marginTop: 6 }}>
            例如「週三下午」。不要寫單位或學生的名字。
          </p>
        </div>
        {error ? (
          <p className={s.error} role="alert">
            {error}
          </p>
        ) : null}
      </main>
      <div className={s.bottom}>
        <button type="button" className={s.primary} disabled={!audience || busy} onClick={open}>
          開始場次
        </button>
      </div>
    </div>
  );
}
