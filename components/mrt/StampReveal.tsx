import Link from "next/link";
import type { OutcomeTitle } from "@/lib/outcomeTitle";

/** The stamp shown inside a simulation's outro hero, the moment it is
 * earned. D11 (2026-12-06): 徽章 is the only earned reward, so the stamp is
 * just the picture for finishing a line's simulation; points stay in the
 * database and are shown nowhere. */
export default function StampReveal({ outcomeTitle }: { outcomeTitle: OutcomeTitle | null }) {
  if (!outcomeTitle) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white/10 px-4 py-3">
      {outcomeTitle && (
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium">
          護照戳章：{outcomeTitle.title}
        </span>
      )}
      <Link
        href="/passport"
        className="ml-auto text-sm font-medium underline underline-offset-2"
      >
        查看護照 →
      </Link>
    </div>
  );
}
