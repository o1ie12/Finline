import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLine } from "@/lib/lines";
import { getPrePostQuestions, publicQuestions } from "@/lib/prePostQuestions";
import { getCurrentStudent } from "@/lib/session";
import PrePostTest from "@/components/PrePostTest";
import { FloatCard } from "@/components/game/FloatCard";
import type { Student } from "@/lib/types";

function isPhase(v: string): v is "pre" | "post" {
  return v === "pre" || v === "post";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; phase: string }>;
}): Promise<Metadata> {
  const { slug, phase } = await params;
  const line = getLine(slug);
  if (!line || !isPhase(phase)) return { title: "找不到測驗" };
  return { title: `${line.name}${phase === "pre" ? "前測" : "後測"}` };
}

/**
 * A course's pre or post test. D4 (master fix Phase D): the page hands the
 * browser the questions only; the server scores them and sends the answers
 * back after a post (app/api/line-test).
 */
export default async function LineTestPage({
  params,
}: {
  params: Promise<{ slug: string; phase: string }>;
}) {
  const { slug, phase } = await params;
  const line = getLine(slug);
  if (!line || !isPhase(phase)) notFound();

  const questions = getPrePostQuestions(line.slug);
  if (questions.length === 0) notFound();

  let student: Student | null = null;
  try {
    student = await getCurrentStudent();
  } catch {
    /* not configured — the test still works, just won't save */
  }

  return (
    <div className="lp-col">
      {!student && (
        <FloatCard as="div" arrive={false}>
          <p className="lp-muted">
            沒有登入也能作答，但分數不會被儲存。
            <Link href="/signup" style={{ color: "var(--ink)", fontWeight: 500, textDecoration: "underline", marginLeft: 4 }}>
              建立帳號或輸入代碼
            </Link>
            。
          </p>
        </FloatCard>
      )}

      <PrePostTest
        lineSlug={line.slug}
        lineName={line.name}
        phase={phase}
        color={line.color}
        colorInk={line.colorInk}
        questions={publicQuestions(questions)}
        backHref={`/line/${line.slug}`}
      />
    </div>
  );
}
