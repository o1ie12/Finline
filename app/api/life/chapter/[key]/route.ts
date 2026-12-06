import { NextResponse } from "next/server";
import { getCurrentStudent } from "@/lib/session";
import { chapterInfo, chapterStep, loadLife, quickQuestions } from "@/lib/lifeGame/lifeServer";
import { BAD_JSON, guarded, readJson } from "../../respond";

export const runtime = "nodejs";

/**
 * A 人生 chapter part. POST { step: "pre", answers } scores the quick
 * questions before; { step: "start" } marks it being played;
 * { step: "finish", answers? } after the station, with the same questions
 * on the chapter's last part; { step: "recap" } when the unit was already
 * done in 課程 (Phase C). Scores are worked out here from the answers.
 */
export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const body = await readJson(req);
  if (body === BAD_JSON) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  return guarded("life chapter", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const res = await chapterStep(student, decodeURIComponent(key), body);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
    const info = chapterInfo(res.life, decodeURIComponent(key));
    // After answering, the right answers and why (the score is already stored).
    const reveal =
      res.score && info
        ? quickQuestions(res.life.state.seed, info.part.slug).map((q) => ({ id: q.id, answer: q.answer, explain: q.explain }))
        : null;
    return NextResponse.json({ info, score: res.score ?? null, reveal, chapterDone: res.chapterDone });
  });
}

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return guarded("life chapter get", async () => {
    const student = await getCurrentStudent();
    if (!student) return NextResponse.json({ error: "no_session" }, { status: 401 });
    const life = await loadLife(student);
    if ("error" in life) return NextResponse.json({ error: life.error }, { status: 500 });
    const info = chapterInfo(life, decodeURIComponent(key));
    if (!info) return NextResponse.json({ error: "not_open" }, { status: 404 });
    return NextResponse.json({ info });
  });
}
