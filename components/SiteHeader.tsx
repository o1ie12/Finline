"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ModeToggle from "@/components/ModeToggle";
import { FLOW_V2, MY_HOME } from "@/lib/flags";
import HelpButton from "@/components/tour/HelpButton";
import SignOutButton from "@/components/SignOutButton";
import { useHeaderSession } from "@/components/site/useHeaderSession";

// 06 G0: with the one-mode flow the header is brand, 路線圖, help, 我的進度
// (關於我們 is in the footer; class mode is on hold and keeps its own URL).
const NAV: Array<{ href: string; label: string; wide?: boolean }> = FLOW_V2
  ? [{ href: "/lines", label: "課程目錄" }]
  : [
      { href: "/lines", label: "課程目錄" },
      { href: "/class", label: "給老師", wide: true },
      { href: "/about", label: "關於錢途", wide: true },
    ];

export default function SiteHeader() {
  const pathname = usePathname();

  const { logoHref, signedIn, name } = useHeaderSession();

  const pill = "flex h-11 items-center whitespace-nowrap rounded-full px-3.5 text-[15px] transition-colors";
  return (
    <>
      <div className="flex h-1.5" aria-hidden="true" data-no-print="" style={{ background: "var(--stripe)" }} />
      <header
        className="sticky top-3 z-40 mx-auto mt-3 flex h-16 w-[calc(100%-32px)] max-w-[1200px] items-center gap-2 rounded-full pl-5 pr-2.5 sm:top-4 sm:mt-4 sm:w-[calc(100%-48px)] sm:gap-5"
        style={{
          background: "var(--glass)",
          backdropFilter: "var(--glass-blur)",
          WebkitBackdropFilter: "var(--glass-blur)",
          border: "1px solid var(--glass-edge)",
          boxShadow: "var(--glass-shadow)",
        }}
      >
        <Link href={logoHref} className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-md py-1">
          <span className="text-[22px] font-medium">錢途</span>
          <span className="hidden text-[13px] font-medium text-ink-soft sm:inline" style={{ fontFamily: "var(--font-sign)" }}>Finline</span>
        </Link>
        {/* Under 360px the row cannot hold 課程目錄 beside 登入 and 免費註冊; a returning
            student needs 登入 more, and the page itself links to the catalogue. */}
        <nav aria-label="主要導覽" className="min-w-0 max-[359px]:hidden">
          <ul className="flex items-center gap-0.5">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href} className={item.wide ? "hidden md:block" : undefined}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`${pill} font-medium ${active ? "bg-black/[.06] text-ink" : "text-ink hover:bg-black/5"}`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <span className="flex-1" />
        {FLOW_V2 ? null : <ModeToggle signedIn={signedIn} />}
        <HelpButton signedIn={signedIn} />
        {signedIn ? (
          <>
            {name ? (
              // Phones show only 登出; the name from sm up.
              <span className="hidden max-w-[10em] truncate text-[15px] font-medium text-ink sm:inline" title={name}>
                {name}
              </span>
            ) : null}
            {/* Phones show only 登出: the logo already goes to the student's progress. */}
            <Link href={logoHref} className={`${pill} hidden bg-ink px-5 font-medium text-white sm:flex`}>
              {MY_HOME}
            </Link>
            <SignOutButton label="登出" className={`${pill} font-medium text-ink hover:bg-black/5 disabled:opacity-60`} />
          </>
        ) : (
          <>
            <Link href="/signup#login" className={`${pill} font-medium text-ink hover:bg-black/5`}>
              登入
            </Link>
            <Link href="/signup" className={`${pill} bg-ink px-5 font-medium text-white`}>
              免費註冊
            </Link>
          </>
        )}
      </header>
    </>
  );
}
