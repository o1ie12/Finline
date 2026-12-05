"use client";

import { useEffect, useRef, useState } from "react";
import { AVATAR_VIEWBOX, AvatarArt } from "@/components/avatar/Avatar";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import type { Avatar } from "@/lib/avatar";
import type { BadgeCard } from "@/lib/groups/badgeMoment";
import s from "./groups.module.css";

export type ShelfBadge = BadgeCard;

const RARITY: Record<ShelfBadge["rarity"], string> = { common: "常見", uncommon: "少見", legendary: "傳說" };
const SIZE = 1080;

/**
 * The 徽章 the student has earned. Each can be made into a share card (the
 * character, the 徽章 and the moment, 1080 x 1080 for LINE), drawn in the
 * browser and shared only when the student taps 分享 or 存下圖片. Nothing
 * is sent anywhere by this page.
 */
export function BadgeShelf({ badges, avatar }: { badges: ShelfBadge[]; avatar: Avatar | null }) {
  const [open, setOpen] = useState<ShelfBadge | null>(null);
  if (badges.length === 0) {
    return <p className={s.empty}>還沒有徽章。在人生裡拒絕一次詐騙、開始定期定額，或存到三個月的緊急預備金，都會拿到一個。</p>;
  }
  return (
    <>
      <ul className={s.badges} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {badges.map((b) => (
          <li key={b.id} className={`${s.badge} ${b.rarity === "legendary" ? s.legendary : ""}`}>
            <span className={s.medal} aria-hidden="true">
              <Icon name="award" size={22} />
            </span>
            <div>
              <p className={s.name}>{b.label}</p>
              <p className={s.meta}>{b.moment}</p>
              <p className={s.rarity}>{RARITY[b.rarity]}</p>
              <button type="button" className={s.small} style={{ marginTop: 8 }} onClick={() => setOpen(b)}>
                做成分享圖
              </button>
            </div>
          </li>
        ))}
      </ul>
      {open ? <BadgeShareSheet badge={open} avatar={avatar} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "currentColor";
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > max && line) {
      lines.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}

/** The 徽章 share card in a sheet: drawn here, shared or saved only on a tap. Also opened from the 人生 home's notice. */
export function BadgeShareSheet({ badge, avatar, onClose }: { badge: BadgeCard; avatar: Avatar | null; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const art = useRef<SVGSVGElement>(null);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function draw() {
      const c = canvas.current;
      const ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      const font = getComputedStyle(document.body).fontFamily;
      const ink = cssVar("--ink");
      const ink3 = cssVar("--ink-3");
      ctx.fillStyle = cssVar("--surface-2");
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = cssVar("--surface");
      ctx.beginPath();
      ctx.roundRect(60, 60, SIZE - 120, SIZE - 120, 48);
      ctx.fill();

      // The character, from the drawn SVG (it carries its own colours).
      if (art.current) {
        const svg = new XMLSerializer().serializeToString(art.current);
        const img = new Image();
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        await img.decode().catch(() => undefined);
        if (cancelled) return;
        if (img.complete && img.naturalWidth > 0) {
          const h = 560;
          const w = (h * AVATAR_VIEWBOX.width) / AVATAR_VIEWBOX.height;
          ctx.drawImage(img, 120, 160, w, h);
        }
      }

      // The 徽章.
      const cx = 760;
      const cy = 330;
      ctx.fillStyle = badge.rarity === "legendary" ? ink : cssVar("--line-soft");
      ctx.beginPath();
      ctx.arc(cx, cy, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = badge.rarity === "legendary" ? cssVar("--ink-inv") : cssVar("--line-ink");
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 44px ${font}`;
      ctx.fillText(badge.label.slice(0, 3), cx, cy);

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = ink;
      ctx.font = `700 64px ${font}`;
      ctx.fillText(badge.label, 560, 560);
      ctx.fillStyle = ink3;
      ctx.font = `500 34px ${font}`;
      ctx.fillText(`徽章 · ${RARITY[badge.rarity]}`, 560, 616);

      ctx.fillStyle = ink;
      ctx.font = `600 46px ${font}`;
      wrap(ctx, `「${badge.moment}」`, SIZE - 240).forEach((line, i) => ctx.fillText(line, 120, 820 + i * 62));

      ctx.fillStyle = ink3;
      ctx.font = `500 30px ${font}`;
      ctx.fillText("錢途 Finline", 120, SIZE - 100);
      if (!cancelled) setReady(true);
    }
    void draw();
    return () => {
      cancelled = true;
    };
  }, [badge]);

  async function share() {
    const c = canvas.current;
    if (!c) return;
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
    if (!blob) return;
    const file = new File([blob], `finline-${badge.id}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch {
        return; // closed the share screen: nothing to do
      }
    }
    save(blob);
  }

  function save(blob?: Blob) {
    const c = canvas.current;
    if (!c) return;
    const done = (b: Blob | null) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finline-${badge.id}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNote("已存下圖片。");
    };
    if (blob) done(blob);
    else c.toBlob(done, "image/png");
  }

  return (
    <Sheet label={`${badge.label} 分享圖`} onClose={onClose}>
      <div className={s.preview}>
        <canvas ref={canvas} width={SIZE} height={SIZE} aria-label={`分享圖：${badge.label}，${badge.moment}`} role="img" />
        {avatar ? (
          <svg ref={art} className={s.offstage} xmlns="http://www.w3.org/2000/svg" width={AVATAR_VIEWBOX.width} height={AVATAR_VIEWBOX.height} viewBox={`0 0 ${AVATAR_VIEWBOX.width} ${AVATAR_VIEWBOX.height}`} aria-hidden="true">
            <AvatarArt avatar={avatar} mood="calm" />
          </svg>
        ) : null}
        <p className={s.meta}>圖上只有你的角色、徽章和這一刻，沒有名字和金額。按了才會分享。</p>
        {note ? <p className={s.meta}>{note}</p> : null}
        <Button onClick={() => void share()} disabled={!ready}>
          分享
        </Button>
        <Button variant="secondary" onClick={() => save()} disabled={!ready}>
          存下圖片
        </Button>
        <SheetClose />
      </div>
    </Sheet>
  );
}
