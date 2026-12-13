import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PublicHeader from "@/components/site/PublicHeader";
import SiteTabs from "@/components/site/SiteTabs";
import f from "@/components/site/siteFrame.module.css";
import { TABS_V2 } from "@/lib/flags";

/**
 * The public site: landing, about, signup, the line catalogue, class mode.
 * Renders exactly what the root layout rendered before the redesign split
 * the app into route groups (no URL changed). With NEXT_PUBLIC_TABS_V2 the
 * header is the flat one every public page shares (rebuild Phase 1), and the
 * page sits in the same frame as the signed-in screens (Phase 2): the four
 * tabs at the bottom on a phone, in the sidebar on a desktop.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  if (TABS_V2) {
    return (
      <div className={f.frame}>
        <SiteTabs />
        <div className={f.col}>
          <div className={f.top}>
            <PublicHeader />
          </div>
          <main id="content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </div>
      </div>
    );
  }
  return (
    <>
      <SiteHeader />
      <main id="content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
