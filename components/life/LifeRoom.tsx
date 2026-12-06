"use client";

/**
 * 人生 home: the room behind the character, drawn flat to match the art.
 * A background, not a character (characters come from artists only). One
 * room per place the life puts the player: their bedroom at home, the
 * family living room, a dorm, a rented 雅房 or 套房. Taiwanese flat details:
 * a tiled floor, aluminium windows with iron bars (鐵窗), the building
 * across the lane with its AC units, a tear-off wall calendar on the
 * game's month, a standing fan. Mood only changes the light, never what is
 * in the room (RULE 6 in lib/avatar.ts).
 *
 * The viewBox runs 140 units of bare wall above the furniture and is
 * sliced from the bottom: a tall desktop scene crops wall, not furniture;
 * a wide phone scene crops the top of the wall.
 *
 * `fit="wide"` (the desktop home, 2026-12-06): the drawing is shown whole
 * (meet, from the bottom) and the wall, the trim and the floor run on past
 * both sides and above, so the room fills a screen of any shape while the
 * furniture stays whole between the side cards.
 */
import { useId, useSyncExternalStore } from "react";
import type { Mood } from "@/lib/avatar";
import s from "./lifeRoom.module.css";

export type RoomKind = "bedroom" | "living" | "dorm" | "rented" | "studio";

/** The room for a place, as lifeView words it. */
export function roomFor(place: string): RoomKind {
  if (place.includes("你的房間")) return "bedroom";
  if (place.includes("宿舍")) return "dorm";
  if (place.includes("套房")) return "studio";
  if (place.includes("雅房")) return "rented";
  return "living";
}

const WALL: Record<RoomKind, { wall: string; trim: string; floor: string; grout: string }> = {
  bedroom: { wall: "#dfe8f1", trim: "#c6d3df", floor: "#d8d0c4", grout: "#c7bdae" },
  living: { wall: "#e4ebe2", trim: "#cdd8cb", floor: "#dcd3c6", grout: "#c9bfb0" },
  dorm: { wall: "#e6e3ee", trim: "#d0cbe0", floor: "#d3d3cf", grout: "#bfbfba" },
  rented: { wall: "#ebe8e3", trim: "#d6d1c9", floor: "#d6cfc5", grout: "#c3bbaf" },
  studio: { wall: "#e2e9ee", trim: "#cbd6de", floor: "#c9b49b", grout: "#b39d84" },
};

/** Floor tiles in light perspective: rows get deeper toward the viewer. */
function Floor({ k, wide }: { k: RoomKind; wide: boolean }) {
  const c = WALL[k];
  const rows = [452, 482, 520, 568];
  // Wide: the tiles go on to both edges of the screen.
  const cols = Array.from({ length: wide ? 41 : 11 }, (_, i) => i - (wide ? 20 : 5));
  const x0 = wide ? -BEYOND : 0;
  const w = wide ? 600 + BEYOND * 2 : 600;
  return (
    <g>
      <rect x={x0} y="430" width={w} height="170" fill={c.floor} />
      <rect x={x0} y="424" width={w} height="8" fill={c.trim} />
      {rows.map((y) => (
        <line key={y} x1={x0} y1={y} x2={x0 + w} y2={y} stroke={c.grout} strokeWidth="2" />
      ))}
      {cols.map((i) => (
        <line key={i} x1={300 + i * 62} y1="432" x2={300 + i * 104} y2="600" stroke={c.grout} strokeWidth="2" />
      ))}
    </g>
  );
}

/** An aluminium window with iron bars and the building across the lane. */
/** Day, dusk or night by the clock in Taipei, so a player at 11 pm sees night out the window. */
type Sky = "day" | "dusk" | "night";
const SKY: Record<Sky, { top: string; bottom: string; front: string; side: string; pane: string; lit: string }> = {
  day: { top: "#9fd0f2", bottom: "#e4f3fb", front: "#d9cfc2", side: "#cdd4cf", pane: "#9fb3c4", lit: "#9fb3c4" },
  dusk: { top: "#f0a77a", bottom: "#fbe0b8", front: "#c9b6a6", side: "#b9bdc0", pane: "#8a98a8", lit: "#ffd98a" },
  night: { top: "#16213d", bottom: "#33406a", front: "#4a4f63", side: "#3c4255", pane: "#2c3247", lit: "#ffd27a" },
};
/** Checks the sky every ten minutes; useSyncExternalStore re-renders only when it changes. */
function subscribeSky(onChange: () => void): () => void {
  const t = window.setInterval(onChange, 10 * 60 * 1000);
  return () => window.clearInterval(t);
}
const daySky = (): Sky => "day";
function skyNow(): Sky {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Taipei" }).format(new Date()));
  return h >= 19 || h < 6 ? "night" : h >= 17 ? "dusk" : "day";
}

function Window({ x, y, w, h, sky, fill }: { x: number; y: number; w: number; h: number; sky: Sky; fill: string }) {
  const bars = Math.max(3, Math.round(w / 26));
  const c = SKY[sky];
  return (
    <g>
      <rect x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx="4" fill="#b9c2cb" />
      <rect x={x} y={y} width={w} height={h} fill={fill} />
      {/* the building across the lane */}
      <rect x={x + w * 0.08} y={y + h * 0.28} width={w * 0.62} height={h * 0.72} fill={c.front} />
      <rect x={x + w * 0.72} y={y + h * 0.42} width={w * 0.28} height={h * 0.58} fill={c.side} />
      {[0, 1, 2].map((r) =>
        [0, 1].map((col) => (
          <rect
            key={`${r}${col}`}
            x={x + w * (0.14 + col * 0.28)}
            y={y + h * (0.36 + r * 0.2)}
            width={w * 0.16}
            height={h * 0.1}
            rx="1"
            fill={(r + col) % 2 === 0 ? c.lit : c.pane}
          />
        )),
      )}
      {/* AC units hanging off the building */}
      <rect x={x + w * 0.42} y={y + h * 0.5} width={w * 0.14} height={h * 0.09} rx="2" fill="#f2f2ef" />
      <circle cx={x + w * 0.47} cy={y + h * 0.545} r={h * 0.025} fill="#b8bdc2" />
      <rect x={x + w * 0.14} y={y + h * 0.7} width={w * 0.14} height={h * 0.09} rx="2" fill="#f2f2ef" />
      <circle cx={x + w * 0.19} cy={y + h * 0.745} r={h * 0.025} fill="#b8bdc2" />
      {/* the sliding frame and the iron bars */}
      <rect x={x + w / 2 - 3} y={y} width="6" height={h} fill="#b9c2cb" />
      {Array.from({ length: bars }, (_, i) => (
        <rect key={i} x={x + ((i + 0.5) * w) / bars - 1.5} y={y} width="3" height={h} fill="#5d6670" opacity="0.85" />
      ))}
      <rect x={x} y={y + h * 0.62} width={w} height="3" fill="#5d6670" opacity="0.85" />
      <rect x={x - 12} y={y + h + 8} width={w + 24} height="8" rx="2" fill="#aeb8c1" />
    </g>
  );
}

function Plant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0 C-22 -18 -26 -48 -8 -62 C-4 -40 2 -26 0 0Z" fill="#4f9a6b" />
      <path d="M0 0 C18 -22 30 -50 14 -70 C6 -46 0 -28 0 0Z" fill="#3f8a5c" />
      <path d="M0 0 C-6 -30 4 -60 0 -80 C10 -56 8 -28 0 0Z" fill="#5fae7a" />
      <path d="M-18 0 H18 L14 28 H-14Z" fill="#c8794f" />
      <rect x="-20" y="-3" width="40" height="7" rx="2" fill="#b4673f" />
    </g>
  );
}

function Fan({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="118" rx="26" ry="7" fill="#9aa3ab" />
      <rect x="-3" y="34" width="6" height="84" fill="#aab2b9" />
      <circle cx="0" cy="0" r="38" fill="#f3f5f6" stroke="#aab2b9" strokeWidth="4" />
      {[0, 120, 240].map((a) => (
        <ellipse key={a} cx="0" cy="-17" rx="9" ry="17" fill="#8fc2e8" transform={`rotate(${a})`} />
      ))}
      <circle cx="0" cy="0" r="6" fill="#7b858e" />
    </g>
  );
}

/** A tear-off calendar on the wall, open at the game's month. */
function Calendar({ x, y, month }: { x: number; y: number; month: number | null }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-1" y="-6" width="56" height="74" rx="3" fill="#d8dde2" />
      <rect x="0" y="0" width="54" height="68" rx="2" fill="#ffffff" />
      <rect x="0" y="0" width="54" height="18" rx="2" fill="#c8402f" />
      <circle cx="27" cy="-6" r="3" fill="#7b858e" />
      {month ? (
        <text x="27" y="54" textAnchor="middle" fontSize="30" fontWeight="700" fill="#2b3036" fontFamily="var(--life-num)">
          {month}
        </text>
      ) : null}
      <text x="27" y="13" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff" fontFamily="var(--life-font)">
        月
      </text>
    </g>
  );
}

function Desk({ x, lamp = true }: { x: number; lamp?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="352" width="190" height="14" rx="3" fill="#b98a5e" />
      <rect x="10" y="366" width="10" height="84" fill="#a2774f" />
      <rect x="170" y="366" width="10" height="84" fill="#a2774f" />
      <rect x="110" y="366" width="60" height="38" rx="2" fill="#c99a6c" />
      <rect x="132" y="382" width="16" height="4" rx="2" fill="#8c6440" />
      {/* books and a test paper */}
      <rect x="18" y="318" width="44" height="10" rx="2" fill="#1f5fb8" />
      <rect x="22" y="328" width="40" height="11" rx="2" fill="#e0a526" />
      <rect x="16" y="339" width="48" height="13" rx="2" fill="#2f8f6b" />
      <rect x="78" y="340" width="46" height="12" rx="1" fill="#ffffff" transform="rotate(-4 100 346)" />
      {lamp ? (
        <g>
          <rect x="150" y="344" width="30" height="8" rx="3" fill="#3c4650" />
          <rect x="162" y="296" width="5" height="50" fill="#3c4650" transform="rotate(12 164 346)" />
          <path d="M140 300 L176 286 L184 306 L150 316Z" fill="#e0a526" />
        </g>
      ) : null}
    </g>
  );
}

function Bed({ x, w, blanket, low = false }: { x: number; w: number; blanket: string; low?: boolean }) {
  const top = low ? 470 : 430;
  return (
    <g>
      <rect x={x} y={top} width={w} height={600 - top} fill="#9c7a58" />
      <rect x={x} y={top - 26} width={w} height="30" rx="6" fill="#f4f1ec" />
      <rect x={x + 12} y={top - 40} width="70" height="26" rx="10" fill="#ffffff" />
      <rect x={x} y={top - 10} width={w} height="56" rx="8" fill={blanket} />
      <rect x={x} y={top + 36} width={w} height="10" fill="#000" opacity="0.06" />
    </g>
  );
}

function Sofa({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="352" width="210" height="64" rx="14" fill="#a9483a" />
      <rect x="-6" y="394" width="222" height="54" rx="12" fill="#bf5546" />
      <rect x="-14" y="378" width="26" height="74" rx="10" fill="#a9483a" />
      <rect x="198" y="378" width="26" height="74" rx="10" fill="#a9483a" />
      <rect x="24" y="370" width="50" height="32" rx="8" fill="#e8c46a" transform="rotate(-8 49 386)" />
      <rect x="2" y="448" width="10" height="16" fill="#6f4a2f" />
      <rect x="198" y="448" width="10" height="16" fill="#6f4a2f" />
    </g>
  );
}

function TvCabinet({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="392" width="190" height="52" rx="4" fill="#9b7653" />
      <rect x="10" y="402" width="80" height="32" rx="2" fill="#8a6847" />
      <rect x="100" y="402" width="80" height="32" rx="2" fill="#8a6847" />
      <rect x="30" y="300" width="130" height="80" rx="5" fill="#2b3036" />
      <rect x="36" y="306" width="118" height="68" rx="2" fill="#3f4a55" />
      <rect x="84" y="380" width="22" height="12" fill="#2b3036" />
    </g>
  );
}

function Box({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width="76" height="56" rx="2" fill="#c9a274" />
      <rect x="0" y="0" width="76" height="12" fill="#b88f60" />
      <rect x="30" y="0" width="16" height="56" fill="#e3d2b0" opacity="0.8" />
    </g>
  );
}

function Fridge({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="330" width="78" height="120" rx="8" fill="#f2f4f5" stroke="#cfd6db" strokeWidth="3" />
      <line x1="0" y1="372" x2="78" y2="372" stroke="#cfd6db" strokeWidth="3" />
      <rect x="62" y="342" width="5" height="20" rx="2" fill="#aab2b9" />
      <rect x="62" y="384" width="5" height="30" rx="2" fill="#aab2b9" />
      <rect x="14" y="300" width="44" height="30" rx="4" fill="#3c4650" />
    </g>
  );
}

function Bunk({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="150" width="10" height="300" fill="#7b858e" />
      <rect x="200" y="150" width="10" height="300" fill="#7b858e" />
      <rect x="0" y="230" width="210" height="34" rx="4" fill="#8aa0b6" />
      <rect x="0" y="216" width="210" height="16" rx="4" fill="#f4f1ec" />
      <rect x="0" y="390" width="210" height="34" rx="4" fill="#d7b46a" />
      <rect x="0" y="376" width="210" height="16" rx="4" fill="#f4f1ec" />
      {[290, 320, 350].map((y) => (
        <rect key={y} x="-26" y={y} width="30" height="5" fill="#7b858e" />
      ))}
      <rect x="-30" y="264" width="6" height="186" fill="#7b858e" />
    </g>
  );
}

function Pendant({ x, top = -140 }: { x: number; top?: number }) {
  return (
    <g>
      <line x1={x} y1={top} x2={x} y2="70" stroke="#6b737b" strokeWidth="3" />
      <path d={`M${x - 26} 92 Q${x} 58 ${x + 26} 92Z`} fill="#3c4650" />
      <circle cx={x} cy="94" r="9" fill="#ffe9a8" />
    </g>
  );
}

function Poster({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width="96" height="120" rx="3" fill="#f7f2e8" />
      <rect x="6" y="6" width="84" height="80" fill="#9cc6e8" />
      <circle cx="66" cy="28" r="10" fill="#f3c34f" />
      <path d="M6 86 L36 42 L54 64 L66 50 L90 86Z" fill="#4f7a5f" />
      <path d="M36 42 L42 51 L30 51Z" fill="#ffffff" />
      <rect x="14" y="96" width="68" height="6" rx="3" fill="#c8402f" />
      <rect x="24" y="106" width="48" height="4" rx="2" fill="#b7aea0" />
    </g>
  );
}

/** How far the wide room's wall and floor run past the drawing, in its units. */
const BEYOND = 2400;

export function LifeRoom({ place, month, mood, fit = "slice" }: { place: string; month: number | null; mood: Mood; fit?: "slice" | "wide" }) {
  const wide = fit === "wide";
  const k = roomFor(place);
  const c = WALL[k];
  // The clock, read in the browser only: the server and the first render
  // in the browser both draw day, so they match; then the phone's own hour.
  const sky = useSyncExternalStore(subscribeSky, skyNow, daySky);
  // Ids of its own, so two rooms on one page never share a gradient.
  const id = "room" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg
      className={s.room}
      data-fit={fit}
      viewBox="0 -140 600 740"
      preserveAspectRatio={wide ? "xMidYMax meet" : "xMidYMax slice"}
      overflow={wide ? "visible" : undefined}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SKY[sky].top} />
          <stop offset="1" stopColor={SKY[sky].bottom} />
        </linearGradient>
        <radialGradient id={`${id}glow`} {...(wide ? { gradientUnits: "userSpaceOnUse", cx: 300, cy: 120, r: 620 } : { cx: 0.5, cy: 0.35, r: 0.7 })}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {wide ? <rect x={-BEYOND} y={-140 - BEYOND} width={600 + BEYOND * 2} height={572 + BEYOND} fill={c.wall} /> : <rect x="0" y="-140" width="600" height="572" fill={c.wall} />}
      {k === "bedroom" ? (
        <>
          <Window x={372} y={92} w={168} h={168} sky={sky} fill={`url(#${id}sky)`} />
          <Poster x={56} y={120} />
          <Calendar x={448} y={318} month={month} />
          <Floor k={k} wide={wide} />
          <Desk x={20} />
          <Plant x={470} y={248} scale={0.7} />
          <Bed x={412} w={190} blanket="#7fa7d9" low />
        </>
      ) : k === "living" ? (
        <>
          <Window x={60} y={86} w={180} h={170} sky={sky} fill={`url(#${id}sky)`} />
          <Calendar x={474} y={150} month={month} />
          <Floor k={k} wide={wide} />
          <TvCabinet x={22} />
          <Fan x={250} y={330} />
          <Sofa x={392} />
          <Plant x={560} y={420} />
        </>
      ) : k === "dorm" ? (
        <>
          <Window x={226} y={70} w={150} h={140} sky={sky} fill={`url(#${id}sky)`} />
          <Calendar x={64} y={130} month={month} />
          <Floor k={k} wide={wide} />
          <Desk x={14} />
          <Bunk x={388} />
        </>
      ) : (
        <>
          <Window x={396} y={96} w={140} h={140} sky={sky} fill={`url(#${id}sky)`} />
          <Pendant x={300} top={wide ? -140 - BEYOND : -140} />
          <Calendar x={150} y={140} month={month} />
          <Floor k={k} wide={wide} />
          <Bed x={-10} w={190} blanket={k === "studio" ? "#8fb3a1" : "#a9b4c2"} low />
          {k === "studio" ? <Fridge x={500} /> : <Box x={470} y={392} />}
          <Box x={510} y={436} />
        </>
      )}
      {wide ? (
        <>
          <rect x={-BEYOND} y={-140 - BEYOND} width={600 + BEYOND * 2} height={740 + BEYOND} fill={`url(#${id}glow)`} />
          {/* The character stands further back on a desktop; its shadow comes with it (dash.module.css). */}
          <rect className={s.mood} data-mood={mood} x={-BEYOND} y={-140 - BEYOND} width={600 + BEYOND * 2} height={740 + BEYOND} />
        </>
      ) : (
        <>
          <rect x="0" y="-140" width="600" height="740" fill={`url(#${id}glow)`} />
          {/* Under the character's feet. */}
          <ellipse cx="300" cy="586" rx="92" ry="12" fill="#000" opacity="0.1" />
          <rect className={s.mood} data-mood={mood} x="0" y="-140" width="600" height="740" />
        </>
      )}
    </svg>
  );
}
