"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { hasSessionCookie, readHomeHref } from "@/lib/clientCookies";
import { onSessionChange } from "@/lib/sessionEvents";

/**
 * What a public header knows about the visitor: signed in or not, their
 * nickname, and where the brand link goes. Moved here from SiteHeader
 * (rebuild Phase 1) so the flat header reads the same thing; the logic is
 * unchanged.
 */
export function useHeaderSession(): { logoHref: string; signedIn: boolean; name: string | null; /** The student's stored character (rebuild Phase 2; unchecked, read it with readAvatar). */ avatar: unknown } {
  const pathname = usePathname();

  // Deliberately state+effect, not read-during-render: this attribute
  // legitimately differs between the server render (always "/", no cookie
  // access) and a signed-in client ("/dashboard") — exactly the case
  // suppressHydrationWarning exists for. But suppressHydrationWarning only
  // silences React's mismatch *warning*; it doesn't reliably force the DOM
  // attribute itself to update to the client-computed value, so the link
  // was found to stay stuck at the server's "/" for signed-in visitors even
  // though hasSessionCookie() was computing correctly. Starting both server
  // and client renders at the same "/" and correcting it in an effect after
  // mount sidesteps the mismatch entirely instead of relying on hydration
  // reconciliation for it.
  const [logoHref, setLogoHref] = useState("/");
  const [signedIn, setSignedIn] = useState(false);
  // The signed-in student's name, read from GET /api/session on the client
  // so the root layout stays static.
  const [name, setName] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<unknown>(null);

  // On mount and after a sign-in or sign-out elsewhere on the page
  // (lib/sessionEvents): re-read the session. No cookie: signed out, no
  // request. The server is the truth: a stale cookie with no student reads
  // as signed out.
  useEffect(() => {
    let alive = true;
    const read = () => {
      if (!hasSessionCookie()) {
        setSignedIn(false);
        setName(null);
        setLogoHref("/");
        return;
      }
      setSignedIn(true);
      setLogoHref(readHomeHref());
      fetch("/api/session", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { student?: { name?: string; avatar?: unknown } | null } | null) => {
          if (!alive || !d) return;
          if (d.student) {
            setName(d.student.name ?? null);
            setAvatar(d.student.avatar ?? null);
          } else {
            setSignedIn(false);
            setName(null);
            setLogoHref("/");
          }
        })
        .catch(() => {});
    };
    // Browser-only state (a cookie, a fetch), read after mount.
    read();
    const off = onSessionChange(read);
    return () => {
      alive = false;
      off();
    };
  }, []);
  // Correcting browser-only state (a cookie) after mount, not mirroring a
  // prop/state change — the case react-hooks/set-state-in-effect doesn't
  // distinguish from the anti-pattern it's meant to catch.
  useEffect(() => {
    if (!hasSessionCookie()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSignedIn(true);
    // Home goes to whichever destination matches the student's stored mode,
    // which is what "returning to the app lands them in the right place"
    // actually means in practice.
    setLogoHref(readHomeHref());
    // Re-read on navigation, not just on mount. The header persists across
    // client-side routing, so a mount-only effect leaves the logo pointing at
    // whatever the mode was when the tab opened — switching to 模擬 and then
    // clicking home would send the student back to 學習.
  }, [pathname]);

  return { logoHref, signedIn, name, avatar };
}
