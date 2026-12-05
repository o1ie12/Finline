import { NextResponse } from "next/server";
import {
  getSimulationRun,
  addCoachMessage,
  getLatestCoachMessage,
  isNotConfigured,
} from "@/lib/db";
import { getCurrentStudent } from "@/lib/session";
import { generateCoachForRun } from "@/lib/coach";
import { COACH_PER_STUDENT, coachGlobal, hit } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const runId = (body as Record<string, unknown>)?.run_id;
  if (typeof runId !== "string" || !runId) {
    return NextResponse.json({ error: "missing_run_id" }, { status: 400 });
  }

  try {
    const student = await getCurrentStudent();
    if (!student) {
      return NextResponse.json({ error: "no_session" }, { status: 401 });
    }

    const run = await getSimulationRun(runId);
    if (!run) {
      return NextResponse.json({ error: "run_not_found" }, { status: 404 });
    }
    // Only the owner of the run may request coaching on it.
    if (run.student_id !== student.id) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    // A run is coached once: asking again (a reload, a second visit) gets
    // the saved reply and costs nothing. Whether it came from a model is not
    // stored, so it is served as `stub: true` (the panel then shows no "AI"
    // badge: under-claim).
    const saved = await getLatestCoachMessage(run.id);
    if (saved) return NextResponse.json({ message: saved.message, stub: true, saved: true });

    // Each paid model call counts against the student's daily cap and the
    // site's (lib/rateLimit.ts). Over either, the deterministic coach answers.
    const allowModel = async () => {
      const [mine, all] = await Promise.all([hit(COACH_PER_STUDENT, student.id), hit(coachGlobal(), "all")]);
      const global = coachGlobal();
      const taiwanDay = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
      console.info(`[coach] ${taiwanDay} (Taiwan): model calls today ${all}/${global.max}; this student ${mine}/${COACH_PER_STUDENT.max}`);
      return mine <= COACH_PER_STUDENT.max && all <= global.max;
    };

    const { message, stub } = await generateCoachForRun(run, allowModel);
    // Only a model's reply is saved: the deterministic one is free to
    // rebuild, and saving it would keep a run from ever getting the model.
    if (!stub) await addCoachMessage(run.id, message);

    return NextResponse.json({ message, stub });
  } catch (e) {
    if (isNotConfigured(e)) {
      return NextResponse.json(
        { error: "coach_not_configured" },
        { status: 503 },
      );
    }
    console.error("coach failed", e);
    return NextResponse.json({ error: "coach_failed" }, { status: 502 });
  }
}
