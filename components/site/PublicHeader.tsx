"use client";

import Link from "next/link";
import { MY_HOME } from "@/lib/flags";
import HelpButton from "@/components/tour/HelpButton";
import SignOutButton from "@/components/SignOutButton";
import { useHeaderSession } from "./useHeaderSession";
import { BrandMark } from "./BrandMark";
import s from "./publicHeader.module.css";

/**
 * The one header for every public page (rebuild Phase 1, docs/brand.md):
 * flat on the paper with a hairline under it. No glass, no pill, no shadow.
 * The metro stripe above it is the brand mark, once per page. Nothing in it
 * is amber: the page's own next step is.
 *
 * Shown only with NEXT_PUBLIC_TABS_V2, and since Phase 2 only on a phone:
 * above a public page (app/(site)/layout.tsx), the signed-out course page
 * and a visitor's tab screens (components/ui/TabFrame.tsx). On a desktop the
 * sidebar holds the brand, 登入 and 免費註冊. SiteHeader stays until Phase 9.
 *
 * `next`: where sign-up returns to (a course page passes its own path).
 */
export default function PublicHeader({ next }: { next?: string }) {
  const { logoHref, signedIn, name } = useHeaderSession();
  const signup = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  return (
    <>
      <div className={s.stripe} aria-hidden="true" data-no-print="" />
      <header className={s.bar} data-no-print="">
        <div className={s.row}>
          <Link href={logoHref} className={s.brand}>
            <BrandMark />
            錢途 <span>Finline</span>
          </Link>
          {/* Phase 2: no links here. The four tabs under the page are the navigation, so the
              row always has room for 登入 (PR #31), down to the narrowest phone. */}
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
