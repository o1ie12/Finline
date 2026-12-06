import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CLASS_PARTICIPANT_COOKIE } from "@/lib/session";
import { getClassParticipant, getClassRoom, submitClassResult, isNotConfigured, touchClassRoom } from "@/lib/db";
import { isLineSlug } from "@/lib/lines";
import { getPrePostQuestions, scoreAnswers } from "@/lib/prePostQuestions";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const b = (body ?? {}) as Record<string, unknown>;
  const participantId = b.participant_id;

  if (typeof participantId !== "string") {
    return NextResponse.json({ error: "invalid_participant" }, { status: 400 });
  }
  // Only the browser that joined as this participant may submit for them.
  // Anyone holding a projected class code could otherwise post a perfect
  // score under any participant id read off the leaderboard.
  const store = await cookies();
  if (store.get(CLASS_PARTICIPANT_COOKIE)?.value !== participantId) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  // 2026-11-14: a quiz counts correct answers only. A time an older page
  // still sends is ignored, and none is stored.

  try {
    // Master fix Phase D: the browser sends the chosen options and the
    // server scores them against the room's line; the answer key never
    // reaches the browser. Right or wrong per question is kept for the
    // room's percent correct (spec 12 TCH-5).
    const found = await getClassParticipant(participantId);
    if (!found) return NextResponse.json({ error: "participant_not_found" }, { status: 404 });
    const room = await getClassRoom(found.room_id);
    const questions = room && isLineSlug(room.line_slug) ? getPrePostQuestions(room.line_slug) : [];
    const scored = questions.length ? scoreAnswers(questions, b.answers) : null;
    if (!scored) return NextResponse.json({ error: "invalid_answers" }, { status: 400 });
    const picks = b.answers as Record<string, number>;
    const marks = questions.map((q) => picks[q.id] === q.answer);

    const participant = await submitClassResult(participantId, scored.score, null, marks);
    if (!participant) {
      return NextResponse.json({ error: "participant_not_found" }, { status: 404 });
    }
    await touchClassRoom(participant.room_id);
    // A second submit keeps the first score (submitClassResult): show that one.
    return NextResponse.json({ participant, score: participant.score, total: questions.length });
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json({ error: "backend_not_configured" }, { status: 503 });
    }
    console.error("class submit failed", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
