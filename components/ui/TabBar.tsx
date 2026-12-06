"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { LIFE_MAIN, LIFE_SIM } from "@/lib/flags";
import { useTourOptional } from "@/components/tour/TourProvider";
import { TOUR_TARGETS } from "@/lib/tour";
import { Icon, type IconName } from "./icons";
import s from "./ui.module.css";

/**
 * 06 E6.1: the tabs navigate, never act; single-word labels. 2026-11-12:
 * a course platform's three (my learning, the catalogue, grades). With the
 * life simulation on (lib/flags.ts) its two tabs come back.
 */
export const TABS: { href: string; label: string; icon: IconName }[] = LIFE_MAIN
  ? // 人生 (Phase 4): the life first; LIFE_SIM no longer decides the tabs.
    [
      { href: "/life", label: "人生", icon: "today" },
      { href: "/practice", label: "練習", icon: "bolt" },
      { href: "/map", label: "課程", icon: "map" },
      // 組隊 (2026-12-05): groups and 徽章 were only reachable from 設定.
      { href: "/groups", label: "組隊", icon: "group" },
    ]
  : LIFE_SIM
  ? [
      { href: "/today", label: "今天", icon: "today" },
      { href: "/status", label: "狀態", icon: "me" },
      { href: "/map", label: "路線", icon: "map" },
      { href: "/moves", label: "行動", icon: "bolt" },
    ]
  : [
      { href: "/today", label: "學習", icon: "today" },
      { href: "/map", label: "課程", icon: "map" },
      { href: "/grades", label: "成績", icon: "award" },
    ];

/** The tour's anchors on the tabs it explains (lib/tour.ts, the home tour). */
const TAB_TOUR: Record<string, string | undefined> = { "/map": TOUR_TARGETS.tabCourses, "/grades": TOUR_TARGETS.tabGrades };

/** A tab's label: it never moves or hides on hover (D14). */
function Label({ children }: { children: string }) {
  return (
    <span className={s.tabRoll}>
      <span>{children}</span>
    </span>
  );
}

/**
 * 06 E7.13, restyled 2026-10-24: a floating Liquid Glass pill on a phone, a
 * sidebar on a wide screen. 2026-12-05, after the button reel the owner
 * sent: on a phone the active tab is an ink pill whose icon springs in; on
 * the sidebar viewfinder corners frame the active row, open in on hover, and
 * the label stays put (D14). Shown by aria-current, never by colour alone. No badges.
 */
/** The query string, read without a Suspense boundary: empty on the server, the real one after hydration. */
function useSearch(): string {
  return useSyncExternalStore(
    (on) => {
      window.addEventListener("popstate", on);
      return () => window.removeEventListener("popstate", on);
    },
    () => window.location.search,
    () => "",
  );
}

/**
 * Which tab a page belongs to (A3, 2026-12-06). A practice run
 * (/line/<slug>/simulation?practice=1) is 練習, not 課程; a course page is
 * 課程, and so is 轉乘站 (/transfer); a join link is 組隊.
 */
export function activeTab(path: string, search: string): string | null {
  const practice = /^\/line\/[^/]+\/simulation\/?$/.test(path) && new URLSearchParams(search).get("practice") === "1";
  for (const t of TABS) {
    if (path === t.href || path.startsWith(`${t.href}/`)) return t.href;
  }
  if (practice && TABS.some((t) => t.href === "/practice")) return "/practice";
  if ((path.startsWith("/line/") || path === "/transfer" || path.startsWith("/transfer/")) && TABS.some((t) => t.href === "/map")) return "/map";
  if (path.startsWith("/join/") && TABS.some((t) => t.href === "/groups")) return "/groups";
  return null;
}

export function TabBar() {
  const path = usePathname();
  const search = useSearch();
  const active = activeTab(path, search);
  const tour = useTourOptional();
  return (
    <nav className={s.tabbar} aria-label="主要分頁">
      {/* Desktop only: the brand at the top of the sidebar. */}
      <Link href={LIFE_MAIN ? "/life" : "/today"} className={s.tabBrand}>
        <span className={s.tabBrandName}>錢途</span>
        <span className={s.tabBrandEn}>Finline</span>
      </Link>
      {TABS.map((t) => {
        const on = active === t.href;
        return (
          <Link key={t.href} href={t.href} className={s.tab} aria-current={on ? "page" : undefined} data-tour-id={TAB_TOUR[t.href]}>
            <Icon name={t.icon} size={24} filled />
            <Label>{t.label}</Label>
          </Link>
        );
      })}
      {/* 2026-11-23: replays the home tour (desktop side panel; on a phone it is in 設定). On /life it opens the 人生 tour instead (2026-12-05). */}
      <button
        type="button"
        className={`${s.tab} ${s.tabButton} ${s.tabHelp}`}
        onClick={() => (path?.startsWith("/life") ? window.dispatchEvent(new Event("life:tour")) : tour?.start())}
        data-tour-id={TOUR_TARGETS.tabHelp}
      >
        <Icon name="help" size={24} />
        <Label>使用說明</Label>
      </button>
      {/* 設定 holds the sign-in code. On a phone it used to be reachable only
          from the life simulation's 狀態 tab; with that off it shows here too. */}
      <Link
        href="/settings"
        className={`${s.tab} ${s.tabSettings} ${LIFE_SIM && !LIFE_MAIN ? "" : s.tabSettingsPhone}`}
        aria-current={path.startsWith("/settings") ? "page" : undefined}
        data-tour-id={TOUR_TARGETS.tabSettings}
      >
        <Icon name="me" size={24} filled />
        <Label>設定</Label>
      </Link>
    </nav>
  );
}
