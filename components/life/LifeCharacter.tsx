"use client";

/**
 * The student's character in 人生: one of the artist's four people
 * (lib/lifeCharacter.ts), in a rounded portrait frame. Same inputs as
 * components/avatar/Avatar.tsx, so RULE 6 holds: the chosen person and the
 * mood, nothing else. With reduced motion, or when tense or stressed, the
 * first frame is drawn and nothing plays.
 *
 * The runtime and its wasm are loaded on first use and the wasm comes from
 * this site (public/life/rive.wasm, tests/lifeCharacter.test.ts checks it
 * matches the installed runtime), never from a CDN.
 */
import { useEffect, useRef, useState } from "react";
import type { Avatar as AvatarData, Mood } from "@/lib/avatar";
import { CHARACTER_ARTBOARD, RIG, characterOf, rigMotionFor, versioned } from "@/lib/lifeCharacter";
import s from "./lifeCharacter.module.css";

export interface LifeCharacterProps {
  avatar: AvatarData;
  mood?: Mood;
  /** Rendered width and height in px (a square portrait). Default 160. */
  size?: number;
  /** Accessible name, e.g. 「小宇的角色」. Without it the art is decorative. */
  title?: string;
  className?: string;
}

let rigBytes: Promise<Uint8Array> | null = null;
function loadRig(): Promise<Uint8Array> {
  rigBytes ??= fetch(versioned(RIG.src, RIG.bytes))
    .then((r) => {
      if (!r.ok) throw new Error(`rig ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => new Uint8Array(b))
    .catch((e) => {
      rigBytes = null;
      throw e;
    });
  return rigBytes;
}

let runtime: Promise<typeof import("@rive-app/canvas")> | null = null;
function loadRuntime() {
  runtime ??= import("@rive-app/canvas").then((rive) => {
    rive.RuntimeLoader.setWasmUrl(versioned(RIG.wasm, RIG.runtime));
    rive.RuntimeLoader.setWasmFallbackUrl(versioned(RIG.wasmFallback, RIG.runtime));
    rive.RuntimeLoader.setWasmThreadsUrl(null);
    return rive;
  });
  return runtime;
}

/**
 * The artist framed each person small in a big square. The canvas is drawn
 * this much bigger than the frame and shifted up, so head and shoulders fill it.
 */
const ZOOM = 1.25;
const LIFT = 0.2;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

export function LifeCharacter({ avatar, mood = "calm", size = 160, title, className }: LifeCharacterProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const who = characterOf(avatar);

  useEffect(() => {
    let cancelled = false;
    let instance: { cleanup(): void } | null = null;
    const el = canvas.current;
    if (!el) return;
    setReady(false);
    Promise.all([loadRuntime(), loadRig()])
      .then(([rive, bytes]) => {
        if (cancelled) return;
        const moves = rigMotionFor(mood).kind === "stateMachine" && !prefersReducedMotion();
        const r = new rive.Rive({
          // A copy: the runtime may keep the buffer, and every portrait shares the download.
          buffer: bytes.slice().buffer,
          canvas: el,
          artboard: CHARACTER_ARTBOARD[who],
          stateMachines: RIG.stateMachine,
          autoplay: moves,
          layout: new rive.Layout({ fit: rive.Fit.Cover, alignment: rive.Alignment.Center }),
          onLoad: () => {
            if (cancelled) return;
            r.resizeDrawingSurfaceToCanvas();
            setReady(true);
          },
        });
        instance = r;
      })
      .catch(() => {
        // The art failed to load: the reserved space stays empty, the page works.
      });
    return () => {
      cancelled = true;
      instance?.cleanup();
    };
  }, [who, mood]);

  const a11y = title ? ({ role: "img", "aria-label": title } as const) : ({ "aria-hidden": true } as const);
  return (
    <div
      className={`${s.frame} ${className ?? ""}`}
      style={{ width: size, height: size }}
      data-character={who}
      data-mood={mood}
      data-ready={ready ? "1" : "0"}
      {...a11y}
    >
      <canvas
        ref={canvas}
        className={s.canvas}
        width={Math.round(size * ZOOM)}
        height={Math.round(size * ZOOM)}
        style={{ width: size * ZOOM, height: size * ZOOM, left: (-(ZOOM - 1) / 2) * size, top: -LIFT * size }}
      />
    </div>
  );
}

export default LifeCharacter;
