import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ScamTry from "@/components/try/ScamTry";
import { getLine } from "@/lib/lines";
import { pageMeta } from "@/lib/pageMeta";

export const metadata: Metadata = pageMeta({
  title: "60 秒抓詐騙",
  description: "不用帳號，60 秒判讀一連串訊息：哪些是日常，哪些是詐騙話術。",
  path: "/try/scam",
});

/** User-flow spec B1: the 詐騙 line's game, open to anyone, nothing stored. */
export default function TryScamPage() {
  const line = getLine("zhapian");
  if (!line) notFound();
  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-sm font-medium text-ink-soft">60 秒抓詐騙</h1>
      <div className="mt-3">
        <ScamTry color={line.color} colorInk={line.colorInk} />
      </div>
    </div>
  );
}
