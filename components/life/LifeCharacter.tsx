"use client";

/**
 * The student's character in 人生: the artist's Rive rig (lib/lifeCharacter.ts)
 * in the student's colors. Same inputs as components/avatar/Avatar.tsx, so
 * RULE 6 holds: the chosen parts and the mood, nothing else. Tapping the
 * character waves. With reduced motion the first frame is drawn and nothing
 * plays.
 *
 * The runtime and its wasm are loaded on first use and the wasm comes from
 * this site (public/life/rive.wasm, tests/lifeCharacter.test.ts checks it
 * matches the installed runtime), never from a CDN.
 */
import { useEffect, useRef, useState } from "react";
import type { Avatar as AvatarData, Mood } from "@/lib/avatar";
import { RIG, recolorRig, rigColorsFor, rigHiddenFor, rigMotionFor, versioned } from "@/lib/lifeCharacter";
import s from "./lifeCharacter.module.css";

export interface LifeCharacterProps {
  avatar: AvatarData;
  mood?: Mood;
  /** Rendered width in px; height keeps the rig's 3:4. Default 210. */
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

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

export function LifeCharacter({ avatar, mood = "calm", size = 210, title, className }: LifeCharacterProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tap = useRef<(() => void) | null>(null);
  const [ready, setReady] = useState(false);
  const height = Math.round((size * RIG.height) / RIG.width);
  const { skin, hair, hairColor, outfitColor, accessory } = avatar;

  useEffect(() => {
    let cancelled = false;
    let instance: { cleanup(): void } | null = null;
    const el = canvas.current;
    if (!el) return;
    Promise.all([loadRuntime(), loadRig()])
      .then(([rive, bytes]) => {
        if (cancelled) return;
        const buffer = recolorRig(bytes, rigColorsFor({ skin, hairColor, outfitColor, accessory }), rigHiddenFor({ hair })).buffer as ArrayBuffer;
        const still = prefersReducedMotion();
        const motion = rigMotionFor(mood);
        const r = new rive.Rive({
          buffer,
          canvas: el,
          artboard: RIG.artboard,
          ...(motion.kind === "stateMachine" ? { stateMachine: RIG.stateMachine } : { animations: motion.name }),
          autoplay: !still,
          layout: new rive.Layout({ fit: rive.Fit.Contain, alignment: rive.Alignment.BottomCenter }),
          onLoad: () => {
            if (cancelled) return;
            r.resizeDrawingSurfaceToCanvas();
            setReady(true);
          },
        });
        instance = r;
        tap.current = () => {
          if (still || motion.kind !== "stateMachine") return;
          const input = r.stateMachineInputs(RIG.stateMachine)?.find((i) => i.name === RIG.tapInput);
          input?.fire();
        };
      })
      .catch(() => {
        // The art failed to load: the reserved space stays empty, the page works.
      });
    return () => {
      cancelled = true;
      tap.current = null;
      instance?.cleanup();
    };
  }, [skin, hair, hairColor, outfitColor, accessory, mood]);

  const a11y = title ? ({ role: "img", "aria-label": title } as const) : ({ "aria-hidden": true } as const);
  return (
    <div
      className={`${s.frame} ${className ?? ""}`}
      style={{ width: size, height }}
      data-mood={mood}
      data-ready={ready ? "1" : "0"}
      {...a11y}
    >
      <canvas ref={canvas} className={s.canvas} width={size} height={height} onPointerDown={() => tap.current?.()} />
    </div>
  );
}

export default LifeCharacter;
