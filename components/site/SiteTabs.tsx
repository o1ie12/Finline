"use client";

import { TabBar } from "@/components/ui/TabBar";
import { readAvatar } from "@/lib/avatar";
import { skipAvatar } from "@/lib/onboarding";
import { useHeaderSession } from "./useHeaderSession";
import f from "./siteFrame.module.css";

/**
 * The four tabs on a public page (rebuild Phase 2): the same bar the
 * signed-in screens draw (components/ui/TabBar.tsx), at the bottom on a phone
 * and as the sidebar on a desktop, so the public site and the app are one
 * frame. `fl-shell` gives the bar its tokens; `dock` takes the glass off
 * (docs/brand.md: no glass on a public page).
 */
export default function SiteTabs() {
  const { signedIn, name, avatar } = useHeaderSession();
  const profile = signedIn && name ? (readAvatar(avatar) ?? skipAvatar(name)) : null;
  return (
    <div className={`fl-shell ${f.side}`} data-no-print="">
      <div className={f.dock}>
        <TabBar guest={!signedIn} profile={profile} />
      </div>
    </div>
  );
}
