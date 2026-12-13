"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { LIFE_MAIN, LIFE_SIM, TABS_V2 } from "@/lib/flags";
import { BrandMark } from "@/components/site/BrandMark";
import { useTourOptional } from "@/components/tour/TourProvider";
import { TOUR_TARGETS } from "@/lib/tour";
import { activeTab } from "@/lib/activeTab";
import type { Avatar as AvatarData } from "@/lib/avatar";
import { Avatar } from "@/components/avatar/Avatar";
import { Icon, type IconName } from "./icons";
import s from "./ui.module.css";

/**
 * 06 E6.1: the tabs navigate, never act; single-word labels. 2026-11-12:
 * a course platform's three (my learning, the catalogue, grades). With the
 * life simulation on (lib/flags.ts) its two tabs come back.
 */
export const TABS: { href: string; label: string; icon: IconName }[] = TABS_V2
  ? // Rebuild Phase 2 (docs/rebuild.md section 5): the four tabs, the same for a visitor and a student.
    // 練習 became 遊戲; 組隊 opens from 遊戲; 設定 opens from the avatar.
    [
      { href: "/", label: "首頁", icon: "today" },
      { href: "/games", label: "遊戲", icon: "bolt" },
      { href: "/life", label: "人生", icon: "me" },
      { href: "/map", label: "課程", icon: "map" },
    ]
  : LIFE_MAIN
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

const TAB_HREFS = TABS.map((t) => t.href);

/** The student's head, small: the phone bar's way to 設定 with the four tabs. */
function Head({ profile }: { profile: AvatarData }) {
  return (
    <span className={s.tabFace} aria-hidden>
      <Avatar avatar={profile} size={54} />
    </span>
  );
}

/**
 * `guest` (rebuild Phase 2): the visitor is signed out. The bar is the same
 * four tabs; on a desktop the sidebar ends with 登入 and 免費註冊 (on a phone
 * the page's header holds them), and there is no 設定.
 */
export function TabBar({ profile = null, guest = false, next }: { profile?: AvatarData | null; guest?: boolean; /** Where sign-up returns to. */ next?: string }) {
  const path = usePathname();
  const search = useSearch();
  const active = activeTab(path, search, TAB_HREFS);
  const tour = useTourOptional();
  if (TABS_V2) {
    const onLife = path === "/life" || path.startsWith("/life/");
    const settingsOn = path.startsWith("/settings");
    return (
      <nav className={s.tabbar} aria-label="主要分頁" data-no-print="">
        <Link href="/" className={s.tabBrand}>
          <BrandMark />
          <span className={s.tabBrandName}>錢途</span>
          <span className={s.tabBrandEn}>Finline</span>
        </Link>
        {/* Desktop: who is signed in. The card is the way to 設定. */}
        {profile && !guest ? (
          <Link href="/settings" className={`${s.tabProfile} ${s.tabProfileLink}`} aria-current={settingsOn ? "page" : undefined}>
            <span className={s.tabHead} aria-hidden>
              <Avatar avatar={profile} size={112} />
            </span>
            <span className={s.tabWho}>
              <b>{profile.name}</b>
              <span>設定</span>
            </span>
          </Link>
        ) : null}
        {TABS.map((t) => {
          const on = active === t.href;
          return (
            <Link key={t.href} href={t.href} className={s.tab} aria-current={on ? "page" : undefined} data-tour-id={TAB_TOUR[t.href]}>
              <Icon name={t.icon} size={24} filled />
              <Label>{t.label}</Label>
            </Link>
          );
        })}
        {/* 使用說明: where a tour exists (the signed-in frame; on /life the life's own). */}
        {!guest && (tour || onLife) ? (
          <button
            type="button"
            className={`${s.tab} ${s.tabButton} ${s.tabHelp}`}
            onClick={() => (onLife ? window.dispatchEvent(new Event("life:tour")) : tour?.start())}
            data-tour-id={TOUR_TARGETS.tabHelp}
          >
            <Icon name="help" size={24} />
            <Label>使用說明</Label>
          </button>
        ) : null}
        {guest ? (
          <span className={s.tabGuest}>
            <Link href="/signup#login" className={s.tab}>
              <Label>登入</Label>
            </Link>
            <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className={`${s.tab} ${s.tabJoin}`}>
              <Label>免費註冊</Label>
            </Link>
          </span>
        ) : (
          // A phone: the student's head is the fifth cell and opens 設定. A desktop: the row at the foot of the sidebar.
          <Link
            href="/settings"
            className={`${s.tab} ${s.tabSettings} ${s.tabSettingsPhone} ${tour || onLife ? "" : s.tabFoot}`}
            aria-current={settingsOn ? "page" : undefined}
            data-tour-id={TOUR_TARGETS.tabSettings}
          >
            {profile ? <Head profile={profile} /> : null}
            <span className={profile ? s.tabMeIcon : undefined}>
              <Icon name="me" size={24} filled />
            </span>
            <Label>設定</Label>
          </Link>
        )}
      </nav>
    );
  }
  return (
    <nav className={s.tabbar} aria-label="主要分頁">
      {/* Desktop only: the brand at the top of the sidebar. */}
      <Link href={LIFE_MAIN ? "/life" : "/today"} className={s.tabBrand}>
        <span className={s.tabBrandName}>錢途</span>
        <span className={s.tabBrandEn}>Finline</span>
      </Link>
      {/* Desktop only (2026-12-06): who is signed in, as on the 人生 home's left card. */}
      {profile ? (
        <span className={s.tabProfile}>
          <span className={s.tabHead} aria-hidden>
            <Avatar avatar={profile} size={112} />
          </span>
          <b>{profile.name}</b>
        </span>
      ) : null}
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
