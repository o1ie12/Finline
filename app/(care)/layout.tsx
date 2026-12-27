import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CARE_PILOT } from "@/lib/flags";

/**
 * The care pilot's pages (docs/care-pilot.md 4): /s, /session/*. No header,
 * no footer, no links to the rest of the site; noindex (5). Not found
 * unless NEXT_PUBLIC_CARE_PILOT=1.
 */
export const metadata: Metadata = {
  title: "錢途",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function CareLayout({ children }: { children: React.ReactNode }) {
  if (!CARE_PILOT) notFound();
  return <div className="flex-1">{children}</div>;
}
