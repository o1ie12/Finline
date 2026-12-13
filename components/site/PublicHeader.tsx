"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MY_HOME } from "@/lib/flags";
import HelpButton from "@/components/tour/HelpButton";
import SignOutButton from "@/components/SignOutButton";
import { useHeaderSession } from "./useHeaderSession";
import s from "./publicHeader.module.css";

/**
 * The one header for every public page (rebuild Phase 1, docs/brand.md):
 * flat on the paper with a hairline under it. No glass, no pill, no shadow.
 * The metro stripe above it is the brand mark, once per page. Nothing in it
 * is amber: the page's own next step is.
 *
 * Shown only with NEXT_PUBLIC_TABS_V2 (app/(site)/layout.tsx and the
 * signed-out course page); SiteHeader stays as it is until Phase 9. Phase 2
 * adds the four tabs to this frame.
 *
 * `next`: where sign-up returns to (a course page passes its own path).
 */
export default function PublicHeader({ next }: { next?: string }) {
  const pathname = usePathname();
  const { logoHref, signedIn, name } = useHeaderSession();
  const onCatalogue = pathname === "/lines" || pathname.startsWith("/lines/");
  const signup = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  return (
    <>
      <div className={s.stripe} aria-hidden="true" data-no-print="" />
      <header className={s.bar} data-no-print="">
        <div className={s.row}>
          <Link href={logoHref} className={s.brand}>
            錢途 <span>Finline</span>
          </Link>
          {/* Under 360px the row cannot hold 課程目錄 beside 登入 and 免費註冊; a returning
              student needs 登入 more (PR #31), and the page itself links to the catalogue. */}
          <nav aria-label="主要導覽" className={s.nav}>
            <Link href="/lines" aria-current={onCatalogue ? "page" : undefined} className={s.link}>
              課程目錄
            </Link>
          </nav>
          <span className={s.gap} />
          <HelpButton signedIn={signedIn} />
          {signedIn ? (
            <>
              {name ? (
                <span className={s.name} title={name}>
                  {name}
                </span>
              ) : null}
              <Link href={logoHref} className={`${s.link} ${s.main} ${s.wide}`}>
                {MY_HOME}
              </Link>
              <SignOutButton label="登出" className={s.link} />
            </>
          ) : (
            <>
              <Link href="/signup#login" className={s.link}>
                登入
              </Link>
              <Link href={signup} className={`${s.link} ${s.main}`}>
                免費註冊
              </Link>
            </>
          )}
        </div>
      </header>
    </>
  );
}
