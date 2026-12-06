"use client";

import { useState } from "react";
import { SIGNUP_WORDS } from "@/lib/signupWords";

/**
 * D17 (master fix spec, 2026-12-06): 「存下我的學習卡」. Right after sign-up
 * the student can save a picture of their nickname and six-character code to
 * their photos, so the code isn't lost. Drawn on a canvas in the browser and
 * never uploaded. No QR code (a QR holding the code is the password in a
 * picture anyone can scan), and the code is never put in a URL or a file name.
 */

const W = 1080;
const H = 680;

async function drawCard(canvas: HTMLCanvasElement, name: string, code: string): Promise<void> {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const css = getComputedStyle(document.documentElement);
  const token = (n: string, fallback: string) => css.getPropertyValue(n).trim() || fallback;
  const ink = token("--ink", "black");
  const soft = token("--ink-2", "dimgray");
  const paper = token("--surface", "white");
  const rule = token("--hairline", "lightgray");
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts?.ready;

  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 48);
  ctx.fill();
  ctx.strokeStyle = rule;
  ctx.lineWidth = 4;
  ctx.stroke();

  // The metro stripe the site uses on its header.
  const stripe = ["--metro-red", "--metro-blue", "--metro-green", "--metro-yellow"];
  stripe.forEach((t, i) => {
    ctx.fillStyle = token(t, ink);
    ctx.fillRect(72 + i * 64, 72, 56, 10);
  });

  ctx.fillStyle = ink;
  ctx.font = `700 52px ${font}`;
  ctx.fillText("錢途 Finline 學習卡", 72, 168);

  ctx.fillStyle = soft;
  ctx.font = `500 34px ${font}`;
  ctx.fillText("暱稱", 72, 262);
  ctx.fillStyle = ink;
  ctx.font = `600 48px ${font}`;
  ctx.fillText(name, 72, 322);

  ctx.fillStyle = soft;
  ctx.font = `500 34px ${font}`;
  ctx.fillText("登入代碼", 72, 420);
  ctx.fillStyle = ink;
  ctx.font = `700 112px ui-monospace, "IBM Plex Mono", monospace`;
  ctx.fillText(code.split("").join(" "), 72, 530);

  ctx.fillStyle = soft;
  ctx.font = `400 30px ${font}`;
  ctx.fillText(SIGNUP_WORDS.cardNote, 72, 610);
}

export function LearnCard({ name, code }: { name: string; code: string }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const canvas = document.createElement("canvas");
      await drawCard(canvas, name, code);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      if (!blob) throw new Error("no image");
      const file = new File([blob], "finline-學習卡.png", { type: "image/png" });
      // A phone's share sheet has 儲存影像; elsewhere the picture downloads.
      const touch = window.matchMedia("(pointer: coarse)").matches;
      if (touch && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        setNote("在分享選單選「儲存影像」，學習卡就會存進相簿。");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setNote("學習卡已經存到下載的資料夾。");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote("沒有存成功。你也可以直接截圖這個畫面。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={save}
        disabled={busy}
        className="inline-flex w-full items-center justify-center rounded-xl border border-hairline bg-surface px-6 py-3 text-base font-medium hover:border-ink disabled:opacity-60"
      >
        {busy ? "製作中…" : "存下我的學習卡"}
      </button>
      {note ? (
        <p className="mt-2 text-sm text-ink-soft" role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
}
