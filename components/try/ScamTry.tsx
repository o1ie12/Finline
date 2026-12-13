"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import FraudSim from "@/components/sims/FraudSim";
import PlatformPanel from "@/components/mrt/PlatformPanel";
import { FRAUD_CARDS, type FraudOutcome } from "@/lib/sims/fraud";
import { GUEST_GAME_KEY, guestGame, readGuestGame, type GuestGame } from "@/lib/tryGame";
import { track } from "@/lib/track";
import { KeepProgress } from "@/components/onboarding/KeepProgress";
import { hasSessionCookie } from "@/lib/clientCookies";
import { TABS_V2 } from "@/lib/flags";
import { afterDecline, afterGame, askNow, loadGuestPlays, saveGuestPlays } from "@/lib/guestPlays";

/** Told when this tab's stored game changes (sessionStorage fires no event in its own tab). */
const CHANGED = "fs-guest-game";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}
const snapshot = () => {
  try {
    return sessionStorage.getItem(GUEST_GAME_KEY) ?? "";
  } catch {
    return "";
  }
};
/** null on the server: not read yet, so neither the game nor the result is drawn. */
const serverSnapshot = () => null;

function store(value: GuestGame | null) {
  try {
    if (value) sessionStorage.setItem(GUEST_GAME_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(GUEST_GAME_KEY);
  } catch {
    // private mode: the result shows until the page is left
  }
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * /try/scam (user-flow spec B1): the 詐騙 line's 60-second game for a visitor
 * with no account. Nothing is posted or stored on the server; the result
 * stays in this tab so a refresh shows it again.
 */
export default function ScamTry({ color, colorInk }: { color: string; colorInk: string }) {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  // Kept here too, for a tab where sessionStorage cannot be written.
  const [local, setLocal] = useState<GuestGame | null>(null);
  const [round, setRound] = useState(0);
  // Rebuild Phase 2: 留住你的進度, after a guest's second finished game, once.
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    // Browser-only state (localStorage, a cookie), read after mount: a refresh on the result keeps the ask.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (TABS_V2) setAsk(askNow(loadGuestPlays(), hasSessionCookie()));
  }, []);

  const done = useCallback((outcome: FraudOutcome, answers: Record<string, boolean>) => {
    const g = guestGame(outcome, answers, new Date());
    track("game_done", { game: "scam", caught: g.caught, total: g.total });
    setLocal(g);
    store(g);
    if (TABS_V2) {
      const plays = saveGuestPlays(afterGame(loadGuestPlays()));
      const due = askNow(plays, hasSessionCookie());
      setAsk(due);
      if (due) track("guest_wall");
    }
  }, []);

  function notNow() {
    saveGuestPlays(afterDecline(loadGuestPlays()));
    setAsk(false);
  }

  function again() {
    setLocal(null);
    store(null);
    setRound((r) => r + 1);
  }

  if (raw === null) return <div className="min-h-[360px]" aria-hidden="true" />;
  const game = readGuestGame(raw) ?? local;

  if (!game) return <FraudSim key={round} color={color} colorInk={colorInk} guest onGuestDone={done} />;

  const missed = game.missed.map((id) => FRAUD_CARDS.find((c) => c.id === id)).filter((c) => c !== undefined);
  return (
    <div className="space-y-6">
      <PlatformPanel color={color} eyebrow="165 判讀中心 · 結果">
        <h2 className="text-3xl font-bold">
          你抓到 <span className="money">{game.caught}</span> / <span className="money">{game.total}</span> 個詐騙
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-white/85">在人生裡，這種訊息會在你 16 歲那年傳到你手機上。</p>
      </PlatformPanel>

      {missed.length > 0 && (
        <section aria-labelledby="missed-h" className="space-y-3">
          <h3 id="missed-h" className="text-lg font-medium">
            {missed.length === 1 ? "這一則可以再看一次" : "這兩則可以再看一次"}
          </h3>
          {missed.map((c) => (
            <div key={c.id} className="rounded-2xl border border-hairline bg-surface p-4">
              <p className="text-sm font-medium text-ink-soft">{c.sender}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink/90">{c.text}</p>
              <p className="mt-2 rounded-lg bg-bg px-3 py-2 text-sm leading-relaxed text-ink-soft">{c.explain}</p>
            </div>
          ))}
        </section>
      )}

      {ask ? <KeepProgress next="/games" onDecline={notNow} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/life/start?from=game"
          onClick={() => track("game_to_life")}
          className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-ink px-6 py-3 text-base font-medium text-white transition-opacity hover:opacity-90"
        >
          開始你的人生
        </Link>
        {TABS_V2 ? (
          // Rebuild Phase 2 (onboarding step 2): 再玩一局 goes to 遊戲; this game starts fresh next time.
          <Link
            href="/games"
            onClick={() => store(null)}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-hairline bg-surface px-5 py-3 text-base font-medium hover:border-ink"
          >
            再玩一局
          </Link>
        ) : (
          <button
            type="button"
            onClick={again}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-hairline bg-surface px-5 py-3 text-base font-medium hover:border-ink"
          >
            再玩一次
          </button>
        )}
      </div>
      <Link
        href="/lines"
        onClick={() => track("courses_link_click")}
        className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-soft underline underline-offset-4 hover:text-ink"
      >
        只想上課？看課程目錄
      </Link>
    </div>
  );
}
