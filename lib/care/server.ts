import "server-only";
import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CARE_PILOT } from "@/lib/flags";
import { MAX_OPEN_ROOMS, generateRoomCode, isRoomOpen } from "@/lib/classRooms";
import {
  CareUnavailableError,
  getCarePlayer,
  getCareSession,
  insertCareSession,
  isNotConfigured,
  listCareSessionsForHost,
  type CarePlayerRow,
  type CareSessionRow,
} from "@/lib/db";
import { CHECK_COUNT, correctCount, isStep, type Audience, type CareStep } from "./session";

/**
 * Server side of the care session (docs/care-pilot.md 4): the flag, the
 * player cookie, opening a session, and what a player's device is told.
 */

/** Binds a device to its player, so closing the tab and joining again resumes (4.2). */
export const CARE_PLAYER_COOKIE = "fs_care_player";
const PLAYER_COOKIE_AGE = 60 * 60 * 12;

export function careOff(): NextResponse | null {
  return CARE_PILOT ? null : NextResponse.json({ error: "not_found" }, { status: 404 });
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function careError(e: unknown, label: string): NextResponse {
  if (e instanceof CareUnavailableError) return NextResponse.json({ error: "unavailable", message: "現在還不能開場次。" }, { status: 503 });
  if (isNotConfigured(e)) return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
  console.error(label, e);
  return NextResponse.json({ error: "server_error" }, { status: 500 });
}

/** A session counts as open like a class room: not ended, used within 48 hours (lib/classRooms.ts). */
export function sessionOpen(s: CareSessionRow, now = new Date()): boolean {
  return isRoomOpen({ status: s.status === "ended" ? "finished" : "waiting", created_at: s.created_at, started_at: null, last_active_at: s.last_active_at, keep_until: null }, now);
}

/** A new session for a host, at most MAX_OPEN_ROOMS open at once. */
export async function openSession(hostId: string, audience: Audience): Promise<CareSessionRow | "too_many"> {
  const mine = await listCareSessionsForHost(hostId);
  if (mine.filter((s) => sessionOpen(s)).length >= MAX_OPEN_ROOMS) return "too_many";
  for (let i = 0; i < 8; i++) {
    const made = await insertCareSession({ code: generateRoomCode(randomInt), host_student_id: hostId, audience, playlist: "first" });
    if (made) return made;
  }
  throw new Error("could not draw a free session code");
}

export interface PlayerView {
  playerId: string;
  nickname: string;
  audience: Audience;
  step: CareStep;
  /** Right answers out of five in each round, once that round is done. */
  preRight: number | null;
  postRight: number | null;
  total: number;
  ended: boolean;
}

export function playerView(p: CarePlayerRow, s: CareSessionRow): PlayerView {
  return {
    playerId: p.id,
    nickname: p.nickname,
    audience: s.audience,
    step: isStep(p.step) ? p.step : "pre",
    preRight: p.pre ? correctCount(p.pre) : null,
    postRight: p.post ? correctCount(p.post) : null,
    total: CHECK_COUNT,
    ended: s.status === "ended",
  };
}

export async function playerFromCookie(): Promise<string | null> {
  const v = (await cookies()).get(CARE_PLAYER_COOKIE)?.value;
  return v && /^[0-9a-f-]{36}$/i.test(v) ? v : null;
}

export function withPlayerCookie(res: NextResponse, playerId: string): NextResponse {
  res.cookies.set(CARE_PLAYER_COOKIE, playerId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: PLAYER_COOKIE_AGE });
  return res;
}

/** The player and their session, for a player id sent by the device. */
export async function loadPlayer(id: unknown): Promise<{ player: CarePlayerRow; session: CareSessionRow } | null> {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const player = await getCarePlayer(id);
  if (!player) return null;
  const session = await getCareSession(player.session_id);
  return session ? { player, session } : null;
}
