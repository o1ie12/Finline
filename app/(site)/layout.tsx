import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PublicHeader from "@/components/site/PublicHeader";
import { TABS_V2 } from "@/lib/flags";

/**
 * The public site: landing, about, signup, the line catalogue, class mode.
 * Renders exactly what the root layout rendered before the redesign split
 * the app into route groups (no URL changed). With NEXT_PUBLIC_TABS_V2 the
 * header is the flat one every public page shares (rebuild Phase 1).
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {TABS_V2 ? <PublicHeader /> : <SiteHeader />}
      <main id="content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
