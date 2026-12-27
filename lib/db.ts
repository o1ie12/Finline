import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { randomInt, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { generateAccessCode } from "@/lib/accessCode";
import { hashAccessCode, hashedOnly } from "@/lib/accessCodeHash";
import { JOIN_WINDOW_MS, generateRoomCode as roomCode, isKept, isRoomOpen } from "@/lib/classRooms";
import { isLineSlug, lineIdForSlug } from "@/lib/lines";
import { bankVersionOf, prePostBankVersion } from "@/lib/prePostQuestions";
import { EXPORT_TEST_COLUMNS, type ExportTest } from "@/lib/groups/export";
import type { SimKind } from "@/lib/sims/types";
import type { GroupMemberRow, GroupRow, ProductEvent, ResultContext, ScoreEvent, StudentBadge, StudentHome, StudentMode } from "@/lib/types";
import { mergeProfile, type StudentProfile } from "@/lib/studentProfile";
import type {
  Student,
  ModuleProgress,
  SimulationRun,
  CoachMessage,
  LineTest,
  LineCompletion,
  ClassRoom,
  ClassParticipant,
  HistoricalPrice,
  SimPortfolio,
  LifeGameSave,
  TaskResultRow,
  DailyActivity,
} from "@/lib/types";

/**
 * Persistence lives entirely on the server. Production uses Supabase
 * (Postgres). For local development without credentials, an opt-in
 * file-backed store (USE_DEV_STORE=1, dev only) lets the full flow be
 * exercised end to end. With neither configured, calls throw
 * BackendNotConfiguredError and the API routes return a clean 503.
 */

export class BackendNotConfiguredError extends Error {
  constructor() {
    super("Backend not configured");
    this.name = "BackendNotConfiguredError";
  }
}

export function isNotConfigured(e: unknown): e is BackendNotConfiguredError {
  return e instanceof BackendNotConfiguredError;
}

type Backend = "supabase" | "dev" | "none";

function backend(): Backend {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return "supabase";
  }
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.USE_DEV_STORE === "1"
  ) {
    return "dev";
  }
  return "none";
}

export function isBackendConfigured(): boolean {
  return backend() !== "none";
}

// --- Supabase client (lazy singleton) ---
let _supabase: SupabaseClient | null = null;
function supabase(): SupabaseClient {
  if (!_supabase) {
    _supabase = createClient(
      process.env.SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return _supabase;
}

export interface CreateStudentInput {
  name: string;
  school: string;
  grade: string;
}

export interface CreateRunInput {
  student_id: string;
  line_slug: string;
  // Names the SHAPE of outcome_summary, not the line. A line that replaces
  // its simulation mints a new kind, so historical rows stay readable as what
  // they actually are. See lib/sims/types.ts.
  kind: SimKind;
  rent_choice?: string | null; // First Salary sim only
  savings_rate?: number | null; // First Salary sim only
  spending_choices: Record<string, unknown>;
  outcome_summary: Record<string, unknown>;
  /** migration-28: 'practice' for a 練習 replay. Omitted = course. */
  context?: ResultContext;
}

// Older dev-store rows predate line_slug; treat them as the flagship line.
function withLineSlug(run: SimulationRun): SimulationRun {
  return run.line_slug ? run : { ...run, line_slug: "qixin" };
}

// ---------------------------------------------------------------------------
// Dev file store
// ---------------------------------------------------------------------------
interface DevData {
  students: Student[];
  module_progress: ModuleProgress[];
  simulation_runs: SimulationRun[];
  coach_messages: CoachMessage[];
  line_tests: LineTest[];
  class_rooms: ClassRoom[];
  class_participants: ClassParticipant[];
  /** migration-27: wrong room codes per visitor (salted hash), for the join limit. */
  class_join_attempts?: { ip_hash: string; attempted_at: string }[];
  historical_prices: HistoricalPrice[];
  sim_portfolios: SimPortfolio[];
  line_completions: LineCompletion[];
  life_game_saves: LifeGameSave[];
  task_results: TaskResultRow[];
  daily_activity: DailyActivity[];
  /** migration-30: the score ledger. */
  task_first_answers?: { student_id: string; task_set_id: string; step_id: string; correct: boolean; answered_at: string }[];
  score_events?: ScoreEvent[];
  student_badges?: StudentBadge[];
  /** migration-31: 組隊. */
  groups?: GroupRow[];
  group_members?: GroupMemberRow[];
  /** migration-32: 「檢舉這個組隊」. */
  group_reports?: GroupReportRow[];
  /** migration-36: the anonymous product event log. */
  product_events: ProductEvent[];
  /** migration-38: the care pilot's sessions (docs/care-pilot.md 4). */
  care_sessions?: CareSessionRow[];
  care_players?: CarePlayerRow[];
  care_help_taps?: CareHelpRow[];
}

/** migration-32: one member's report of a friend group's name. */
export interface GroupReportRow {
  group_id: string;
  reporter_student_id: string;
  name: string;
  created_at: string;
}

const DEV_FILE = path.join(process.cwd(), ".devstore.json");
let devWriteChain: Promise<unknown> = Promise.resolve();

async function devRead(): Promise<DevData> {
  try {
    const raw = await fs.readFile(DEV_FILE, "utf8");
    const parsed = JSON.parse(raw) as DevData;
    // Older dev-store files predate these fields — default them rather than
    // requiring every existing local .devstore.json to be deleted.
    parsed.line_tests = parsed.line_tests ?? [];
    parsed.class_rooms = parsed.class_rooms ?? [];
    parsed.class_participants = parsed.class_participants ?? [];
    parsed.historical_prices = parsed.historical_prices ?? [];
    parsed.sim_portfolios = parsed.sim_portfolios ?? [];
    parsed.line_completions = parsed.line_completions ?? [];
    parsed.life_game_saves = parsed.life_game_saves ?? [];
    parsed.task_results = parsed.task_results ?? [];
    parsed.daily_activity = parsed.daily_activity ?? [];
    parsed.product_events = parsed.product_events ?? [];
    // migration-37: everyone lands on 人生 until they choose 課程.
    for (const st of parsed.students ?? []) st.home = st.home ?? "life";
    return parsed;
  } catch {
    return {
      students: [],
      module_progress: [],
      simulation_runs: [],
      coach_messages: [],
      line_tests: [],
      class_rooms: [],
      class_participants: [],
      historical_prices: [],
      sim_portfolios: [],
      line_completions: [],
      life_game_saves: [],
      task_results: [],
      daily_activity: [],
      product_events: [],
    };
  }
}

// Serialize read-modify-write so concurrent requests don't clobber the file.
function devMutate<T>(fn: (data: DevData) => Promise<T> | T): Promise<T> {
  const run = devWriteChain.then(async () => {
    const data = await devRead();
    const result = await fn(data);
    // Write then rename (atomic): a read during the write never sees a
    // half-written file (an empty store, so "no session").
    const tmp = `${DEV_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmp, DEV_FILE);
    return result;
  });
  devWriteChain = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
// The code-based path always generates and stores a code, unlike the
// generic Student.access_code (nullable, since a Google-only account has
// none) — narrow the return type so callers don't need to null-check it.
export async function createStudent(
  input: CreateStudentInput,
): Promise<Student & { access_code: string }> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      let code = generateAccessCode();
      while (data.students.some((s) => s.access_code === code || (s.access_code_hash && s.access_code_hash === hashAccessCode(code)))) {
        code = generateAccessCode();
      }
      const student: Student = {
        id: randomUUID(),
        name: input.name,
        school: input.school,
        grade: input.grade,
        // G1: the plain code is kept only until the rollout's step 4.
        access_code: hashedOnly() ? null : code,
        access_code_hash: hashAccessCode(code),
        session_epoch: 0,
        google_uid: null,
        google_email: null,
        points_total: 0,
        mode: null, // not chosen yet — the app asks once
        profile: {},
        created_at: new Date().toISOString(),
      };
      data.students.push(student);
      // The caller shows the code once; it is not read back from the store.
      return { ...student, access_code: code };
    });
  }

  // Supabase — retry a few times on the (very unlikely) access_code collision.
  const db = supabase();
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateAccessCode();
    const hash = hashAccessCode(code);
    const row: Record<string, unknown> = { name: input.name, school: input.school, grade: input.grade, access_code: hashedOnly() ? null : code };
    let { data, error } = await db
      .from("students")
      .insert(hash ? { ...row, access_code_hash: hash } : row)
      .select()
      .single();
    // Before migration-33 there is no hash column: store the code as before.
    if (error && hash && lacksMigration33(error)) ({ data, error } = await db.from("students").insert({ ...row, access_code: code }).select().single());
    if (!error && data) return { ...(data as Student), access_code: code };
    // 23505 = unique_violation → regenerate code and retry
    if (error && error.code !== "23505") {
      throw new Error(`createStudent failed: ${error.message}`);
    }
  }
  throw new Error("createStudent failed: could not generate a unique code");
}

export async function getStudentByCode(
  code: string,
): Promise<Student | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const hash = hashAccessCode(code);
  if (b === "dev") {
    const found = (await devRead()).students.find((s) => (hash && s.access_code_hash === hash) || (!hashedOnly() && s.access_code === code)) ?? null;
    // G1: a row from before hashing gets its hash the first time it signs in.
    if (found && hash && !found.access_code_hash) await setStudentCodeHash(found.id, hash);
    return found;
  }

  // G1: by the hash first; then, until the rollout's step 4, by the plain
  // code, and a row found that way gets its hash now.
  const db = supabase();
  if (hash) {
    const { data, error } = await db.from("students").select().eq("access_code_hash", hash).maybeSingle();
    if (error && !lacksMigration33(error)) throw new Error(`getStudentByCode failed: ${error.message}`);
    if (data) return data as Student;
  }
  if (hashedOnly()) return null;
  const { data, error } = await db.from("students").select().eq("access_code", code).maybeSingle();
  if (error) throw new Error(`getStudentByCode failed: ${error.message}`);
  const found = (data as Student) ?? null;
  if (found && hash && !found.access_code_hash) await setStudentCodeHash(found.id, hash).catch(() => undefined);
  return found;
}

/** migration-33 not applied yet: the hash and epoch columns are not there. */
function lacksMigration33(error: { code?: string } | null): boolean {
  return !!error && ["42703", "PGRST204"].includes(error.code ?? "");
}

/** Fill in one student's code hash (the lazy backfill, and scripts/hash-access-codes.ts). */
export async function setStudentCodeHash(studentId: string, hash: string): Promise<boolean> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    return devMutate((data) => {
      const row = data.students.find((s) => s.id === studentId);
      if (!row || row.access_code_hash) return false;
      row.access_code_hash = hash;
      return true;
    });
  }
  const { data, error } = await supabase().from("students").update({ access_code_hash: hash }).eq("id", studentId).is("access_code_hash", null).select("id");
  if (error) {
    if (lacksMigration33(error)) return false;
    throw new Error(`setStudentCodeHash failed: ${error.message}`);
  }
  return ((data as unknown[]) ?? []).length > 0;
}

/** Students who have a plain code and no hash yet (the backfill's list). */
export async function studentsMissingCodeHash(limit = 500): Promise<{ id: string; access_code: string }[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    return (await devRead()).students.filter((s) => s.access_code && !s.access_code_hash).slice(0, limit).map((s) => ({ id: s.id, access_code: s.access_code! }));
  }
  const { data, error } = await supabase().from("students").select("id, access_code").not("access_code", "is", null).is("access_code_hash", null).limit(limit);
  if (error) throw new Error(`studentsMissingCodeHash failed: ${error.message}`);
  return (data ?? []) as { id: string; access_code: string }[];
}

/**
 * G2 「換一組代碼」: a new code for this student, and their session_epoch
 * moves on, so every other session ends: a device signed in by the old code
 * no longer finds anyone, and a signed fs_uid for the old epoch is refused.
 * Returns the new code (shown once) and the new epoch, or null before
 * migration-33 (no epoch to move on).
 */
export async function changeStudentCode(studentId: string): Promise<{ code: string; epoch: number } | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  const plain = !hashedOnly();
  if (b === "dev") {
    return devMutate((data) => {
      const row = data.students.find((s) => s.id === studentId);
      if (!row) return null;
      let code = generateAccessCode();
      while (data.students.some((s) => s.access_code === code || (s.access_code_hash && s.access_code_hash === hashAccessCode(code)))) code = generateAccessCode();
      row.access_code = plain ? code : null;
      row.access_code_hash = hashAccessCode(code);
      row.session_epoch = (row.session_epoch ?? 0) + 1;
      return { code, epoch: row.session_epoch };
    });
  }
  const db = supabase();
  const { data: cur, error: readErr } = await db.from("students").select("session_epoch").eq("id", studentId).maybeSingle();
  if (readErr) {
    if (lacksMigration33(readErr)) return null;
    throw new Error(`changeStudentCode failed: ${readErr.message}`);
  }
  if (!cur) return null;
  const epoch = ((cur as { session_epoch: number }).session_epoch ?? 0) + 1;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateAccessCode();
    const { error } = await db
      .from("students")
      .update({ access_code: plain ? code : null, access_code_hash: hashAccessCode(code), session_epoch: epoch })
      .eq("id", studentId);
    if (!error) return { code, epoch };
    if (error.code !== "23505") throw new Error(`changeStudentCode failed: ${error.message}`);
  }
  throw new Error("changeStudentCode failed: could not generate a unique code");
}

/**
 * Add to a student's running points total (錢途護照). Callers decide *when*
 * to award (first completion only, never on retakes/replays) — this just
 * does the increment. Read-then-write rather than an atomic SQL increment,
 * matching this file's existing risk tolerance elsewhere (e.g. createStudent's
 * retry-on-collision loop): fine at this app's scale, a single student never
 * submits the same completion from two places at once.
 */
/**
 * Record which mode a student is working in. Idempotent — writing the same
 * value again is a no-op, and switching is allowed: mode is a view over one
 * content base, so changing it never touches progress, runs or stamps.
 */
/**
 * Merge named fields into a student's cross-line profile.
 *
 * Read-modify-write rather than a jsonb merge operator, to keep the dev store
 * and Supabase paths identical and the validation in one place. Callers pass
 * only the fields they own; mergeProfile leaves everything else alone, so one
 * line can never clear another's contribution.
 */
export async function updateStudentProfile(
  studentId: string,
  patch: StudentProfile,
): Promise<StudentProfile> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const student = data.students.find((s) => s.id === studentId);
      if (!student) throw new Error("updateStudentProfile: student not found");
      const next = mergeProfile(student.profile, patch);
      student.profile = next as Record<string, unknown>;
      return next;
    });
  }

  const db = supabase();
  const { data: current, error: readError } = await db
    .from("students")
    .select("profile")
    .eq("id", studentId)
    .single();
  if (readError)
    throw new Error(`updateStudentProfile read failed: ${readError.message}`);

  const next = mergeProfile(current?.profile, patch);
  const { error: writeError } = await db
    .from("students")
    .update({ profile: next })
    .eq("id", studentId);
  if (writeError)
    throw new Error(`updateStudentProfile write failed: ${writeError.message}`);
  return next;
}

export async function setStudentMode(
  studentId: string,
  mode: StudentMode,
): Promise<void> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    await devMutate((data) => {
      const student = data.students.find((s) => s.id === studentId);
      if (!student) throw new Error("setStudentMode: student not found");
      student.mode = mode;
      return null;
    });
    return;
  }

  const { error } = await supabase()
    .from("students")
    .update({ mode })
    .eq("id", studentId);
  if (error) throw new Error(`setStudentMode failed: ${error.message}`);
}

export async function addPoints(
  studentId: string,
  amount: number,
): Promise<number> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const student = data.students.find((s) => s.id === studentId);
      if (!student) throw new Error("addPoints: student not found");
      student.points_total = (student.points_total ?? 0) + amount;
      return student.points_total;
    });
  }

  const db = supabase();
  const { data: current, error: readError } = await db
    .from("students")
    .select("points_total")
    .eq("id", studentId)
    .single();
  if (readError) throw new Error(`addPoints read failed: ${readError.message}`);
  const next = (current?.points_total ?? 0) + amount;
  const { error: writeError } = await db
    .from("students")
    .update({ points_total: next })
    .eq("id", studentId);
  if (writeError)
    throw new Error(`addPoints write failed: ${writeError.message}`);
  return next;
}

export async function getStudentById(id: string): Promise<Student | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.students.find((s) => s.id === id) ?? null;
  }

  const { data, error } = await supabase()
    .from("students")
    .select()
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getStudentById failed: ${error.message}`);
  return (data as Student) ?? null;
}

export async function getStudentByGoogleUid(
  googleUid: string,
): Promise<Student | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.students.find((s) => s.google_uid === googleUid) ?? null;
  }

  const { data, error } = await supabase()
    .from("students")
    .select()
    .eq("google_uid", googleUid)
    .maybeSingle();
  if (error)
    throw new Error(`getStudentByGoogleUid failed: ${error.message}`);
  return (data as Student) ?? null;
}

export interface CreateGoogleStudentInput {
  name: string;
  school: string;
  grade: string;
  google_uid: string;
  google_email: string;
}

export type LinkGoogleResult =
  | { ok: true; student: Student }
  | { ok: false; reason: "already_linked_elsewhere" }
  | { ok: false; reason: "code_not_found" }
  | { ok: false; reason: "code_linked_to_different_google" };

/**
 * Attach a Google identity to an existing student record — the "link from
 * settings" action, and the second half of the cold-sign-in "link my code"
 * choice once that flow has resolved a student by code. Never silently
 * reassigns a google_uid that's already linked to a *different* student.
 */
export async function linkGoogleToStudentId(
  studentId: string,
  googleUid: string,
  googleEmail: string,
): Promise<LinkGoogleResult> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const conflicting = await getStudentByGoogleUid(googleUid);
  if (conflicting && conflicting.id !== studentId) {
    return { ok: false, reason: "already_linked_elsewhere" };
  }

  if (b === "dev") {
    const student = await devMutate((data) => {
      const row = data.students.find((s) => s.id === studentId);
      if (!row) return null;
      row.google_uid = googleUid;
      row.google_email = googleEmail;
      return row;
    });
    if (!student) throw new Error("linkGoogleToStudentId: student not found");
    return { ok: true, student };
  }

  const { data, error } = await supabase()
    .from("students")
    .update({ google_uid: googleUid, google_email: googleEmail })
    .eq("id", studentId)
    .select()
    .single();
  if (error)
    throw new Error(`linkGoogleToStudentId failed: ${error.message}`);
  return { ok: true, student: data as Student };
}

/** The cold-sign-in "already have a code? enter it to link" case: resolves
 * the account by its recovery code rather than an already-known student id. */
export async function linkGoogleByAccessCode(
  code: string,
  googleUid: string,
  googleEmail: string,
): Promise<LinkGoogleResult> {
  const student = await getStudentByCode(code);
  if (!student) return { ok: false, reason: "code_not_found" };
  if (student.google_uid && student.google_uid !== googleUid) {
    return { ok: false, reason: "code_linked_to_different_google" };
  }
  return linkGoogleToStudentId(student.id, googleUid, googleEmail);
}

/** The cold-sign-in "start fresh" case: a brand-new account with no
 * access_code, identified going forward purely by its Google identity. */
export async function createStudentWithGoogle(
  input: CreateGoogleStudentInput,
): Promise<Student> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const student: Student = {
        id: randomUUID(),
        name: input.name,
        school: input.school,
        grade: input.grade,
        access_code: null,
        google_uid: input.google_uid,
        google_email: input.google_email,
        points_total: 0,
        mode: null, // not chosen yet — the app asks once
        profile: {},
        created_at: new Date().toISOString(),
      };
      data.students.push(student);
      return student;
    });
  }

  const { data, error } = await supabase()
    .from("students")
    .insert({
      name: input.name,
      school: input.school,
      grade: input.grade,
      access_code: null,
      google_uid: input.google_uid,
      google_email: input.google_email,
    })
    .select()
    .single();
  if (error)
    throw new Error(`createStudentWithGoogle failed: ${error.message}`);
  return data as Student;
}

export async function upsertModuleProgress(
  studentId: string,
  moduleNumber: number,
  quizScore: number,
  quizTotal: number,
): Promise<ModuleProgress> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const now = new Date().toISOString();
      const existing = data.module_progress.find(
        (p) => p.student_id === studentId && p.module_number === moduleNumber,
      );
      if (existing) {
        existing.completed_at = now;
        existing.quiz_score = quizScore;
        existing.quiz_total = quizTotal;
        return existing;
      }
      const row: ModuleProgress = {
        id: randomUUID(),
        student_id: studentId,
        module_number: moduleNumber,
        completed_at: now,
        quiz_score: quizScore,
        quiz_total: quizTotal,
      };
      data.module_progress.push(row);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("module_progress")
    .upsert(
      {
        student_id: studentId,
        module_number: moduleNumber,
        quiz_score: quizScore,
        quiz_total: quizTotal,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "student_id,module_number" },
    )
    .select()
    .single();
  if (error) throw new Error(`upsertModuleProgress failed: ${error.message}`);
  return data as ModuleProgress;
}

export async function getProgress(
  studentId: string,
): Promise<ModuleProgress[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.module_progress
      .filter((p) => p.student_id === studentId)
      .sort((a, b) => a.module_number - b.module_number);
  }

  const { data, error } = await supabase()
    .from("module_progress")
    .select()
    .eq("student_id", studentId)
    .order("module_number", { ascending: true });
  if (error) throw new Error(`getProgress failed: ${error.message}`);
  return (data as ModuleProgress[]) ?? [];
}

export async function createSimulationRun(
  input: CreateRunInput,
): Promise<SimulationRun> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const record = {
    student_id: input.student_id,
    // Dual write. line_id is the durable identity; line_slug stays until it
    // is dropped, both because it is NOT NULL on the sibling tables and
    // because it is the safety net that makes migration-08 reversible.
    line_slug: input.line_slug,
    line_id: lineIdForSlug(input.line_slug),
    kind: input.kind,
    rent_choice: input.rent_choice ?? null,
    savings_rate: input.savings_rate ?? null,
    spending_choices: input.spending_choices,
    outcome_summary: input.outcome_summary,
    ...(input.context && input.context !== "course" ? { context: input.context } : {}),
  };

  if (b === "dev") {
    return devMutate((data) => {
      const row: SimulationRun = {
        id: randomUUID(),
        ...record,
        created_at: new Date().toISOString(),
      };
      data.simulation_runs.push(row);
      return row;
    });
  }

  let { data, error } = await supabase()
    .from("simulation_runs")
    .insert(record)
    .select()
    .single();
  // migration-28 not applied yet: store the run without its context.
  if (error && "context" in record && lacksMigration27(error)) {
    const { context: _drop, ...plain } = record;
    void _drop;
    ({ data, error } = await supabase().from("simulation_runs").insert(plain).select().single());
  }
  if (error) throw new Error(`createSimulationRun failed: ${error.message}`);
  return data as SimulationRun;
}

export async function getSimulationRun(
  runId: string,
): Promise<SimulationRun | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    const row = data.simulation_runs.find((r) => r.id === runId);
    return row ? withLineSlug(row) : null;
  }

  const { data, error } = await supabase()
    .from("simulation_runs")
    .select()
    .eq("id", runId)
    .maybeSingle();
  if (error) throw new Error(`getSimulationRun failed: ${error.message}`);
  return data ? withLineSlug(data as SimulationRun) : null;
}

/** The student's most recent run for one specific line. */
export async function getLatestSimulationRunForLine(
  studentId: string,
  lineSlug: string,
): Promise<SimulationRun | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    const runs = data.simulation_runs
      .map(withLineSlug)
      .filter((r) => r.student_id === studentId && r.line_slug === lineSlug)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return runs[0] ?? null;
  }

  const { data, error } = await supabase()
    .from("simulation_runs")
    .select()
    .eq("student_id", studentId)
    .eq("line_slug", lineSlug)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error)
    throw new Error(`getLatestSimulationRunForLine failed: ${error.message}`);
  return data ? withLineSlug(data as SimulationRun) : null;
}

/**
 * Latest run per line for a student, keyed by line_slug (for the dashboard).
 * `excludePractice`: the life reads this, and 練習 never changes the life.
 */
export async function getLatestSimulationRunsByLine(
  studentId: string,
  opts: { excludePractice?: boolean } = {},
): Promise<Record<string, SimulationRun>> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  let runs: SimulationRun[];
  if (b === "dev") {
    const data = await devRead();
    runs = data.simulation_runs
      .map(withLineSlug)
      .filter((r) => r.student_id === studentId);
  } else {
    const { data, error } = await supabase()
      .from("simulation_runs")
      .select()
      .eq("student_id", studentId)
      .order("created_at", { ascending: false });
    if (error)
      throw new Error(`getLatestSimulationRunsByLine failed: ${error.message}`);
    runs = ((data as SimulationRun[]) ?? []).map(withLineSlug);
  }

  // Keep only the most recent run for each line.
  const byLine: Record<string, SimulationRun> = {};
  for (const run of runs) {
    if (opts.excludePractice && run.context === "practice") continue;
    const existing = byLine[run.line_slug];
    if (!existing || run.created_at > existing.created_at) {
      byLine[run.line_slug] = run;
    }
  }
  return byLine;
}

/** Every simulation run of a student, any context (練習 reads when each line was last played, user-flow D). */
export async function getSimulationRunsForStudent(studentId: string): Promise<SimulationRun[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    const data = await devRead();
    return data.simulation_runs.map(withLineSlug).filter((r) => r.student_id === studentId);
  }
  const { data, error } = await supabase().from("simulation_runs").select().eq("student_id", studentId);
  if (error) throw new Error(`getSimulationRunsForStudent failed: ${error.message}`);
  return ((data as SimulationRun[]) ?? []).map(withLineSlug);
}

export async function addCoachMessage(
  runId: string,
  message: string,
): Promise<CoachMessage> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const row: CoachMessage = {
        id: randomUUID(),
        simulation_run_id: runId,
        message,
        created_at: new Date().toISOString(),
      };
      data.coach_messages.push(row);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("coach_messages")
    .insert({ simulation_run_id: runId, message })
    .select()
    .single();
  if (error) throw new Error(`addCoachMessage failed: ${error.message}`);
  return data as CoachMessage;
}

export async function getLatestCoachMessage(
  runId: string,
): Promise<CoachMessage | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    const msgs = data.coach_messages
      .filter((m) => m.simulation_run_id === runId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return msgs[0] ?? null;
  }

  const { data, error } = await supabase()
    .from("coach_messages")
    .select()
    .eq("simulation_run_id", runId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`getLatestCoachMessage failed: ${error.message}`);
  return (data as CoachMessage) ?? null;
}

// ---------------------------------------------------------------------------
// 前後測 (pre/post line tests)
// ---------------------------------------------------------------------------

export interface CreateLineTestInput {
  student_id: string;
  line_slug: string;
  phase: "pre" | "post";
  score: number;
  total: number;
  /** The bank version the student just answered — prePostBankVersion(). */
  bank_version: number;
  /** migration-28: 'life' for a chapter's quick questions. Omitted = course. */
  context?: ResultContext;
}

/** Records one attempt. A student can retake either phase — callers that
 * want "the" pre/post score should read the most recent row per phase
 * (see getLineTests below), not assume a single row exists. */
export async function createLineTest(
  input: CreateLineTestInput,
): Promise<LineTest> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const row: LineTest = {
        id: randomUUID(),
        ...input,
        line_id: lineIdForSlug(input.line_slug),
        created_at: new Date().toISOString(),
      };
      data.line_tests.push(row);
      return row;
    });
  }

  // Dual write, as in createSimulationRun. These rows are the pre/post
  // learning-gain evidence, so they are the ones least affordable to orphan
  // when a slug changes.
  const { context, ...rest } = input;
  const row = { ...rest, line_id: lineIdForSlug(input.line_slug), ...(context && context !== "course" ? { context } : {}) };
  const { data, error } = await supabase().from("line_tests").insert(row).select().single();
  // migration-28 not applied yet: a chapter's quick questions are not stored
  // as course rows (they would shadow the course's pre/post), so skip them.
  if (error && "context" in row && lacksMigration27(error)) {
    return { id: "unstored", ...row, created_at: new Date().toISOString() } as LineTest;
  }
  if (error) throw new Error(`createLineTest failed: ${error.message}`);
  return data as LineTest;
}

/**
 * Every course 前測/後測 row for these students, with only the columns the
 * class group's export reads (lib/groups/export.ts, Phase G3).
 */
export async function lineTestsForStudents(studentIds: readonly string[]): Promise<ExportTest[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (studentIds.length === 0) return [];
  if (b === "dev") {
    const ids = new Set(studentIds);
    return (await devRead()).line_tests
      .filter((r) => ids.has(r.student_id))
      .map(({ student_id, line_slug, phase, score, total, bank_version, context, created_at }) => ({ student_id, line_slug, phase, score, total, bank_version, context, created_at }));
  }
  const out: ExportTest[] = [];
  for (let i = 0; i < studentIds.length; i += 100) {
    const { data, error } = await supabase().from("line_tests").select(EXPORT_TEST_COLUMNS).in("student_id", studentIds.slice(i, i + 100)).limit(5000);
    if (error) throw new Error(`lineTestsForStudents failed: ${error.message}`);
    out.push(...((data ?? []) as unknown as ExportTest[]));
  }
  return out;
}

/** The student's most recent pre-test and post-test rows for one line, on
 * the line's CURRENT bank version — the only rows the app compares or uses
 * to decide what to offer next. Attempts on an earlier version of the bank
 * come back separately as `earlier`, so they stay visible, labelled as the
 * old bank, and are never set against a score from the new one. */
export async function getLineTests(
  studentId: string,
  lineSlug: string,
): Promise<{
  pre: LineTest | null;
  post: LineTest | null;
  earlier: { pre: LineTest | null; post: LineTest | null };
}> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const current = isLineSlug(lineSlug) ? prePostBankVersion(lineSlug) : 1;

  function latestOfPhase(rows: LineTest[], phase: "pre" | "post") {
    return (
      rows
        .filter((r) => r.phase === phase)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null
    );
  }
  function split(all: LineTest[]) {
    // A 人生 chapter's quick questions are three of the bank, not the course's test.
    const rows = all.filter((r) => (r.context ?? "course") !== "life");
    const now = rows.filter((r) => bankVersionOf(r) === current);
    const old = rows.filter((r) => bankVersionOf(r) !== current);
    return {
      pre: latestOfPhase(now, "pre"),
      post: latestOfPhase(now, "post"),
      earlier: { pre: latestOfPhase(old, "pre"), post: latestOfPhase(old, "post") },
    };
  }

  if (b === "dev") {
    const data = await devRead();
    return split(
      data.line_tests.filter(
        (r) => r.student_id === studentId && r.line_slug === lineSlug,
      ),
    );
  }

  const { data, error } = await supabase()
    .from("line_tests")
    .select()
    .eq("student_id", studentId)
    .eq("line_slug", lineSlug)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`getLineTests failed: ${error.message}`);
  return split((data as LineTest[]) ?? []);
}

// ---------------------------------------------------------------------------
// Class mode
// ---------------------------------------------------------------------------
// No student login required — a classroom guest joins with just a display
// name. host_token (returned only to whoever creates the room) authorizes
// starting/ending a round in place of a full teacher account system.

// spec 12 TCH-5: six characters from the room alphabet, from node:crypto.
function generateRoomCode(): string {
  return roomCode(randomInt);
}

/**
 * migration-27 may not be on a database yet (it is applied by hand). A write
 * that names one of its columns or its table fails with one of these codes;
 * callers then do what they did before it. PostgREST reports a column or
 * table it does not know as PGRST204 / PGRST205, Postgres as 42703 / 42P01.
 */
function lacksMigration27(error: { code?: string } | null): boolean {
  return !!error && ["42703", "42P01", "PGRST204", "PGRST205"].includes(error.code ?? "");
}

export async function createClassRoom(lineSlug: string, hostStudentId: string | null = null): Promise<ClassRoom> {
  return insertClassRoom(lineSlug, {}, "createClassRoom", hostStudentId);
}

/**
 * class_rooms.line_slug is NOT NULL with a foreign key to lines, and a life
 * room is not a line, so a life room stores the capstone line (財務決策線,
 * whose finale reads the life-game state). Readers branch on kind, never on
 * this value. See migration-25.
 */
export const LIFE_ROOM_LINE_SLUG = "caiwujuece";

/** A 人生賽局 class round (migration-25): every team plays the same seed. */
export async function createLifeClassRoom(seed: number, hostStudentId: string | null = null): Promise<ClassRoom> {
  return insertClassRoom(
    LIFE_ROOM_LINE_SLUG,
    { kind: "life", seed },
    "createLifeClassRoom",
    hostStudentId,
  );
}

/** Shared by both room kinds. `extra` is sent only when non-empty, so a quiz
 * room's insert is exactly what it was before migration-25 and still works on
 * a database that does not have the kind / seed columns yet. */
async function insertClassRoom(
  lineSlug: string,
  extra: Pick<ClassRoom, "kind" | "seed">,
  label: string,
  hostStudentId: string | null,
): Promise<ClassRoom> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const hostToken = randomUUID();
  // migration-27: who opened it. Sent only when there is a host, and dropped
  // if the database does not have the column yet.
  let owner: { host_student_id?: string } = hostStudentId ? { host_student_id: hostStudentId } : {};

  if (b === "dev") {
    return devMutate((data) => {
      let code = generateRoomCode();
      while (data.class_rooms.some((r) => r.code === code)) code = generateRoomCode();
      const room: ClassRoom = {
        id: randomUUID(),
        code,
        host_token: hostToken,
        line_slug: lineSlug,
        line_id: lineIdForSlug(lineSlug),
        status: "waiting",
        started_at: null,
        ...extra,
        ...owner,
        last_active_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      data.class_rooms.push(room);
      return room;
    });
  }

  const db = supabase();
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateRoomCode();
    const { data, error } = await db
      .from("class_rooms")
      .insert({
        code,
        host_token: hostToken,
        line_slug: lineSlug,
        line_id: lineIdForSlug(lineSlug),
        status: "waiting",
        ...extra,
        ...owner,
      })
      .select()
      .single();
    if (!error && data) return data as ClassRoom;
    if (lacksMigration27(error) && owner.host_student_id) {
      owner = {};
      continue;
    }
    if (error && error.code !== "23505") {
      throw new Error(`${label} failed: ${error.message}`);
    }
  }
  throw new Error(`${label} failed: could not generate a unique code`);
}

export async function getClassRoomByCode(code: string): Promise<ClassRoom | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.class_rooms.find((r) => r.code === code) ?? null;
  }

  const { data, error } = await supabase()
    .from("class_rooms")
    .select()
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error(`getClassRoomByCode failed: ${error.message}`);
  return (data as ClassRoom) ?? null;
}

export async function getClassRoom(id: string): Promise<ClassRoom | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.class_rooms.find((r) => r.id === id) ?? null;
  }

  const { data, error } = await supabase()
    .from("class_rooms")
    .select()
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getClassRoom failed: ${error.message}`);
  return (data as ClassRoom) ?? null;
}

export type SetRoomStatusResult =
  | { ok: true; room: ClassRoom }
  | { ok: false; reason: "not_found" | "wrong_token" };

/** Requires the host_token returned at room creation — the only check that
 * stands in for a full teacher-account system here. */
export async function setClassRoomStatus(
  roomId: string,
  hostToken: string,
  status: "active" | "finished",
): Promise<SetRoomStatusResult> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const patch: Partial<ClassRoom> =
    status === "active"
      ? { status, started_at: new Date().toISOString() }
      : { status };

  if (b === "dev") {
    const room = await devMutate((data) => {
      const row = data.class_rooms.find((r) => r.id === roomId);
      if (!row) return null;
      if (row.host_token !== hostToken) return "wrong_token" as const;
      Object.assign(row, patch);
      return row;
    });
    if (room === null) return { ok: false, reason: "not_found" };
    if (room === "wrong_token") return { ok: false, reason: "wrong_token" };
    return { ok: true, room };
  }

  const db = supabase();
  const { data: existing, error: readError } = await db
    .from("class_rooms")
    .select()
    .eq("id", roomId)
    .maybeSingle();
  if (readError) throw new Error(`setClassRoomStatus read failed: ${readError.message}`);
  if (!existing) return { ok: false, reason: "not_found" };
  if ((existing as ClassRoom).host_token !== hostToken) {
    return { ok: false, reason: "wrong_token" };
  }
  const { data, error } = await db
    .from("class_rooms")
    .update(patch)
    .eq("id", roomId)
    .select()
    .single();
  if (error) throw new Error(`setClassRoomStatus write failed: ${error.message}`);
  return { ok: true, room: data as ClassRoom };
}

/**
 * spec 12 TCH-5: the rooms this account has open (not ended, used within 48
 * hours), newest first. Phase H: a kept room counts too, between rounds as
 * well, so keeping codes cannot get around the 3-room limit.
 */
export async function listOpenClassRoomsForHost(studentId: string, now: Date = new Date()): Promise<ClassRoom[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  const open = (rows: ClassRoom[]) => rows.filter((r) => isRoomOpen(r, now) || isKept(r, now)).sort((a, b) => b.created_at.localeCompare(a.created_at));

  if (b === "dev") {
    const data = await devRead();
    return open(data.class_rooms.filter((r) => r.host_student_id === studentId));
  }
  const { data, error } = await supabase().from("class_rooms").select().eq("host_student_id", studentId).or(`status.neq.finished,keep_until.gt.${now.toISOString()}`);
  if (lacksMigration35(error)) return listOpenUnkept(studentId, now);
  // Before migration-27 no room has a host: nothing to count.
  if (lacksMigration27(error)) return [];
  if (error) throw new Error(`listOpenClassRoomsForHost failed: ${error.message}`);
  return open((data as ClassRoom[]) ?? []);
}

/** Before migration-35: the open rooms, as before Phase H. */
async function listOpenUnkept(studentId: string, now: Date): Promise<ClassRoom[]> {
  const { data, error } = await supabase().from("class_rooms").select().eq("host_student_id", studentId).neq("status", "finished");
  if (lacksMigration27(error)) return [];
  if (error) throw new Error(`listOpenClassRoomsForHost failed: ${error.message}`);
  return ((data as ClassRoom[]) ?? []).filter((r) => isRoomOpen(r, now)).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** The host closes one of their own rooms. False when it is not theirs. */
export async function closeClassRoomAsHost(roomId: string, studentId: string): Promise<boolean> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const row = data.class_rooms.find((r) => r.id === roomId && r.host_student_id === studentId);
      if (!row) return false;
      row.status = "finished";
      row.keep_until = null;
      return true;
    });
  }
  // Phase H: closing a room also stops keeping its code.
  let { data, error } = await supabase().from("class_rooms").update({ status: "finished", keep_until: null }).eq("id", roomId).eq("host_student_id", studentId).select("id");
  if (lacksMigration35(error)) ({ data, error } = await supabase().from("class_rooms").update({ status: "finished" }).eq("id", roomId).eq("host_student_id", studentId).select("id"));
  if (lacksMigration27(error)) return false;
  if (error) throw new Error(`closeClassRoomAsHost failed: ${error.message}`);
  return (data ?? []).length > 0;
}

/** Something happened in the room: the 48-hour clock starts again. Never fails a request. */
/** migration-35 not applied yet: class_rooms has no keep_until. */
function lacksMigration35(error: { code?: string } | null): boolean {
  return !!error && ["42703", "PGRST204"].includes(error.code ?? "");
}

/**
 * Phase H: the host keeps (or stops keeping) one of their own open quiz
 * rooms for the term. "unavailable" before migration-35.
 */
export async function setClassRoomKeep(roomId: string, studentId: string, until: string | null): Promise<"ok" | "not_found" | "unavailable"> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    return devMutate((data) => {
      const row = data.class_rooms.find((r) => r.id === roomId && r.host_student_id === studentId && r.status !== "finished" && (r.kind ?? "quiz") === "quiz");
      if (!row) return "not_found" as const;
      row.keep_until = until;
      return "ok" as const;
    });
  }
  const { data, error } = await supabase().from("class_rooms").update({ keep_until: until }).eq("id", roomId).eq("host_student_id", studentId).eq("kind", "quiz").neq("status", "finished").select("id");
  if (lacksMigration35(error) || lacksMigration27(error)) return "unavailable";
  if (error) throw new Error(`setClassRoomKeep failed: ${error.message}`);
  return (data ?? []).length > 0 ? "ok" : "not_found";
}

/**
 * Phase H: another round on a kept room's code. The room goes back to
 * waiting and the last round's participants are removed (the host saw the
 * results first). Only the host, only a kept room.
 */
export async function restartKeptClassRoom(roomId: string, studentId: string, now: Date = new Date()): Promise<ClassRoom | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  const patch = { status: "waiting" as const, started_at: null, last_active_at: now.toISOString() };
  if (b === "dev") {
    return devMutate((data) => {
      const row = data.class_rooms.find((r) => r.id === roomId && r.host_student_id === studentId);
      if (!row || !row.keep_until || new Date(row.keep_until).getTime() <= now.getTime()) return null;
      Object.assign(row, patch);
      data.class_participants = data.class_participants.filter((p) => p.room_id !== roomId);
      return { ...row };
    });
  }
  const db = supabase();
  const { data, error } = await db.from("class_rooms").update(patch).eq("id", roomId).eq("host_student_id", studentId).gt("keep_until", now.toISOString()).select().maybeSingle();
  if (lacksMigration35(error)) return null;
  if (error) throw new Error(`restartKeptClassRoom failed: ${error.message}`);
  if (!data) return null;
  const del = await db.from("class_participants").delete().eq("room_id", roomId);
  if (del.error) throw new Error(`restartKeptClassRoom failed: ${del.error.message}`);
  return data as ClassRoom;
}

export async function touchClassRoom(roomId: string, now: Date = new Date()): Promise<void> {
  const b = backend();
  if (b === "none") return;
  try {
    if (b === "dev") {
      await devMutate((data) => {
        const row = data.class_rooms.find((r) => r.id === roomId);
        if (row) row.last_active_at = now.toISOString();
      });
      return;
    }
    const { error } = await supabase().from("class_rooms").update({ last_active_at: now.toISOString() }).eq("id", roomId);
    if (error && !lacksMigration27(error)) console.error("touchClassRoom failed", error.message);
  } catch (e) {
    console.error("touchClassRoom failed", e);
  }
}

// Wrong room codes, for the join limits. A row's ip_hash is either the
// salted hash of a network address or, prefixed `dev:`, of a device's cookie
// (lib/classGuard.ts): the same table and window serve both counts. On a
// database without migration-27 the count lives in this process only (a
// weaker limit, since each server instance counts on its own).
const memoryMisses = new Map<string, number[]>();

/** The times (ms) of this visitor's wrong codes inside the window. */
export async function recentJoinMisses(ipHash: string, now: Date = new Date()): Promise<number[]> {
  const since = now.getTime() - JOIN_WINDOW_MS;
  const fromMemory = () => (memoryMisses.get(ipHash) ?? []).filter((t) => t > since);
  const b = backend();
  if (b === "none") return fromMemory();
  if (b === "dev") {
    const data = await devRead();
    return (data.class_join_attempts ?? []).filter((r) => r.ip_hash === ipHash).map((r) => new Date(r.attempted_at).getTime()).filter((t) => t > since);
  }
  const { data, error } = await supabase().from("class_join_attempts").select("attempted_at").eq("ip_hash", ipHash).gt("attempted_at", new Date(since).toISOString());
  if (error) {
    if (!lacksMigration27(error)) console.error("recentJoinMisses failed", error.message);
    return fromMemory();
  }
  return ((data as { attempted_at: string }[]) ?? []).map((r) => new Date(r.attempted_at).getTime());
}

/** Record one wrong code, and forget every attempt older than the window. */
export async function recordJoinMiss(ipHash: string, now: Date = new Date()): Promise<void> {
  const since = now.getTime() - JOIN_WINDOW_MS;
  const inMemory = () => {
    for (const [k, v] of memoryMisses) {
      const kept = v.filter((t) => t > since);
      if (kept.length) memoryMisses.set(k, kept);
      else memoryMisses.delete(k);
    }
    memoryMisses.set(ipHash, [...(memoryMisses.get(ipHash) ?? []), now.getTime()]);
  };
  const b = backend();
  if (b === "none") return inMemory();
  try {
    if (b === "dev") {
      await devMutate((data) => {
        data.class_join_attempts = (data.class_join_attempts ?? []).filter((r) => new Date(r.attempted_at).getTime() > since);
        data.class_join_attempts.push({ ip_hash: ipHash, attempted_at: now.toISOString() });
      });
      return;
    }
    const db = supabase();
    const { error } = await db.from("class_join_attempts").insert({ ip_hash: ipHash, attempted_at: now.toISOString() });
    if (error) {
      if (!lacksMigration27(error)) console.error("recordJoinMiss failed", error.message);
      return inMemory();
    }
    await db.from("class_join_attempts").delete().lt("attempted_at", new Date(since).toISOString());
  } catch (e) {
    console.error("recordJoinMiss failed", e);
    inMemory();
  }
}

/** `team` is for life rooms (migration-25). Leave it out for a quiz room:
 * the insert is then exactly what it was before, and works on a database
 * without the team column. */
export async function joinClassRoom(
  roomId: string,
  displayName: string,
  team?: string | null,
): Promise<ClassParticipant> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const teamField = team === undefined ? {} : { team };

  if (b === "dev") {
    return devMutate((data) => {
      const row: ClassParticipant = {
        id: randomUUID(),
        room_id: roomId,
        display_name: displayName,
        score: 0,
        total_ms: null,
        submitted_at: null,
        ...teamField,
        joined_at: new Date().toISOString(),
      };
      data.class_participants.push(row);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("class_participants")
    .insert({ room_id: roomId, display_name: displayName, ...teamField })
    .select()
    .single();
  if (error) throw new Error(`joinClassRoom failed: ${error.message}`);
  return data as ClassParticipant;
}

/** One class participant by id (master fix Phase D: the quiz is scored on the server, against its room's line). */
export async function getClassParticipant(participantId: string): Promise<ClassParticipant | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    const data = await devRead();
    return data.class_participants.find((p) => p.id === participantId) ?? null;
  }
  const { data, error } = await supabase().from("class_participants").select().eq("id", participantId).maybeSingle();
  if (error) throw new Error(`getClassParticipant failed: ${error.message}`);
  return (data as ClassParticipant) ?? null;
}

export async function submitClassResult(
  participantId: string,
  score: number,
  /** Not measured any more (2026-11-14: a quiz counts correct answers only); null on new rows. */
  totalMs: number | null,
  /** migration-27: right or wrong per question, for the room's percent correct. */
  answers: boolean[] | null = null,
): Promise<ClassParticipant | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const base = { score, total_ms: totalMs, submitted_at: new Date().toISOString() };
  const patch = answers ? { ...base, answers } : base;

  // First submission sticks. Without this, the same browser could replay
  // the round and overwrite its score with a better one — the participant
  // cookie only proves who is posting, not that they have not posted before.
  // A second submit returns the row as it stands rather than an error, so the
  // client's own "submitted" state stays consistent with the leaderboard.
  if (b === "dev") {
    return devMutate((data) => {
      const row = data.class_participants.find((p) => p.id === participantId);
      if (!row) return null;
      if (row.submitted_at) return row;
      Object.assign(row, patch);
      return row;
    });
  }

  const write = (values: typeof base | typeof patch) =>
    supabase().from("class_participants").update(values).eq("id", participantId).is("submitted_at", null).select().maybeSingle();
  let { data, error } = await write(patch);
  // Before migration-27 there is no answers column: the score still counts.
  if (lacksMigration27(error) && answers) ({ data, error } = await write(base));
  if (error) throw new Error(`submitClassResult failed: ${error.message}`);
  if (data) return data as ClassParticipant;
  // Nothing updated: either unknown, or already submitted — read it back so
  // the caller can tell the two apart and the client sees the standing score.
  const { data: existing } = await supabase()
    .from("class_participants")
    .select()
    .eq("id", participantId)
    .maybeSingle();
  return (existing as ClassParticipant) ?? null;
}

/** A room's participants. The order here (score, then the time older rows
 * carry) is no longer shown anywhere: the class screen lists students in
 * the order they joined, without scores (app/api/class/leaderboard). */
export async function getClassParticipants(roomId: string): Promise<ClassParticipant[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  function sorted(rows: ClassParticipant[]) {
    return [...rows].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aMs = a.total_ms ?? Infinity;
      const bMs = b.total_ms ?? Infinity;
      return aMs - bMs;
    });
  }

  if (b === "dev") {
    const data = await devRead();
    return sorted(data.class_participants.filter((p) => p.room_id === roomId));
  }

  const { data, error } = await supabase()
    .from("class_participants")
    .select()
    .eq("room_id", roomId);
  if (error) throw new Error(`getClassParticipants failed: ${error.message}`);
  return sorted((data as ClassParticipant[]) ?? []);
}

// ---------------------------------------------------------------------------
// Historical replay simulator (2b)
// ---------------------------------------------------------------------------
// See lib/historicalPricesSeed.ts for the real (TWSE/TPEx) seed data these
// functions load.

/** Seeding only — replaces any existing rows for the given tickers/dates.
 * Called once by scripts/seed-historical-prices.ts, never at request time. */
export async function bulkInsertHistoricalPrices(
  rows: HistoricalPrice[],
): Promise<number> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const key = (r: { ticker: string; date: string }) => `${r.ticker}|${r.date}`;
      const existing = new Map(data.historical_prices.map((r) => [key(r), r]));
      for (const row of rows) existing.set(key(row), row);
      data.historical_prices = Array.from(existing.values());
      return rows.length;
    });
  }

  const db = supabase();
  const BATCH = 500;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const { error } = await db
      .from("historical_prices")
      .upsert(batch, { onConflict: "ticker,date" });
    if (error) throw new Error(`bulkInsertHistoricalPrices failed: ${error.message}`);
  }
  return rows.length;
}

/** Supabase/PostgREST caps an unbounded .select() at a default row limit
 * (commonly 1000) — historical_prices has ~4,700+ rows (6 tickers × ~790
 * trading days), well past that, so a plain select silently truncates
 * instead of erroring. Pages through with .range() until a page comes back
 * short, which is the correctness fix every read against this table needs. */
async function selectAllRows<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  errorLabel: string,
): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw new Error(`${errorLabel} failed: ${error.message}`);
    const page = data ?? [];
    out.push(...page);
    if (page.length < PAGE) break;
  }
  return out;
}

/** Sorted distinct trading dates in the seed data — the shared "calendar"
 * every ticker's prices are keyed against. */
export async function getHistoricalDates(): Promise<string[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return Array.from(new Set(data.historical_prices.map((r) => r.date))).sort();
  }

  const rows = await selectAllRows<{ date: string }>(
    (from, to) =>
      supabase()
        .from("historical_prices")
        .select("date")
        .order("date", { ascending: true })
        .range(from, to),
    "getHistoricalDates",
  );
  return Array.from(new Set(rows.map((r) => r.date))).sort();
}

/** All tickers' closing prices on one date. */
export async function getPricesOnDate(date: string): Promise<Record<string, number>> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    const out: Record<string, number> = {};
    for (const r of data.historical_prices) {
      if (r.date === date) out[r.ticker] = r.closing_price;
    }
    return out;
  }

  const { data, error } = await supabase()
    .from("historical_prices")
    .select("ticker, closing_price")
    .eq("date", date);
  if (error) throw new Error(`getPricesOnDate failed: ${error.message}`);
  const out: Record<string, number> = {};
  for (const r of (data as { ticker: string; closing_price: number }[]) ?? []) {
    out[r.ticker] = r.closing_price;
  }
  return out;
}

/** All tickers' prices across several dates at once — batches what would
 * otherwise be one getPricesOnDate call per point on the sparkline. */
export async function getPricesForDates(
  dates: string[],
): Promise<Record<string, Record<string, number>>> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  const dateSet = new Set(dates);
  const out: Record<string, Record<string, number>> = {};

  if (b === "dev") {
    const data = await devRead();
    for (const r of data.historical_prices) {
      if (!dateSet.has(r.date)) continue;
      (out[r.date] ??= {})[r.ticker] = r.closing_price;
    }
    return out;
  }

  const rows = await selectAllRows<{ ticker: string; date: string; closing_price: number }>(
    (from, to) =>
      supabase()
        .from("historical_prices")
        .select("ticker, date, closing_price")
        .in("date", dates)
        .range(from, to),
    "getPricesForDates",
  );
  for (const r of rows) {
    (out[r.date] ??= {})[r.ticker] = r.closing_price;
  }
  return out;
}

export async function getSimPortfolio(studentId: string): Promise<SimPortfolio | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.sim_portfolios.find((p) => p.student_id === studentId) ?? null;
  }

  const { data, error } = await supabase()
    .from("sim_portfolios")
    .select()
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw new Error(`getSimPortfolio failed: ${error.message}`);
  return (data as SimPortfolio) ?? null;
}

export interface CreateSimPortfolioInput {
  student_id: string;
  sim_start_date: string;
  holdings: Record<string, number>;
  cash_balance: number;
}

export async function createSimPortfolio(
  input: CreateSimPortfolioInput,
): Promise<SimPortfolio> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  const record = {
    student_id: input.student_id,
    sim_start_date: input.sim_start_date,
    sim_current_date: input.sim_start_date,
    holdings: input.holdings,
    cash_balance: input.cash_balance,
    last_advanced_at: new Date().toISOString(),
    revealed: false,
  };

  if (b === "dev") {
    return devMutate((data) => {
      const row: SimPortfolio = { ...record, created_at: new Date().toISOString() };
      data.sim_portfolios.push(row);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("sim_portfolios")
    .insert(record)
    .select()
    .single();
  if (error) throw new Error(`createSimPortfolio failed: ${error.message}`);
  return data as SimPortfolio;
}

export interface UpdateSimPortfolioInput {
  sim_current_date?: string;
  holdings?: Record<string, number>;
  cash_balance?: number;
  last_advanced_at?: string;
  revealed?: boolean;
}

export async function updateSimPortfolio(
  studentId: string,
  patch: UpdateSimPortfolioInput,
): Promise<SimPortfolio | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const row = data.sim_portfolios.find((p) => p.student_id === studentId);
      if (!row) return null;
      Object.assign(row, patch);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("sim_portfolios")
    .update(patch)
    .eq("student_id", studentId)
    .select()
    .maybeSingle();
  if (error) throw new Error(`updateSimPortfolio failed: ${error.message}`);
  return (data as SimPortfolio) ?? null;
}


// ---------------------------------------------------------------------------
// Line completions (migration-20). Completion is kept once earned.
// ---------------------------------------------------------------------------

/** Slugs of the lines this student has a recorded completion for. */
export async function getLineCompletions(studentId: string): Promise<Set<string>> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    const data = await devRead();
    return new Set(
      data.line_completions.filter((c) => c.student_id === studentId).map((c) => c.line_slug),
    );
  }
  const { data, error } = await supabase()
    .from("line_completions")
    .select("line_slug")
    .eq("student_id", studentId);
  if (error) throw new Error(`getLineCompletions failed: ${error.message}`);
  return new Set(((data as { line_slug: string }[]) ?? []).map((r) => r.line_slug));
}

/** Record that a student completed a line. Idempotent: the first record wins. */
export async function recordLineCompletion(studentId: string, lineSlug: string): Promise<void> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    await devMutate((data) => {
      if (data.line_completions.some((c) => c.student_id === studentId && c.line_slug === lineSlug)) return;
      data.line_completions.push({
        id: randomUUID(),
        student_id: studentId,
        line_slug: lineSlug,
        completed_at: new Date().toISOString(),
      });
    });
    return;
  }
  const { error } = await supabase()
    .from("line_completions")
    .upsert(
      { student_id: studentId, line_slug: lineSlug },
      { onConflict: "student_id,line_slug", ignoreDuplicates: true },
    );
  if (error) throw new Error(`recordLineCompletion failed: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Avatar (migration-22)
// ---------------------------------------------------------------------------

/** Store the character built at onboarding. null clears it (the creator is
 * then shown again). The caller validates the shape. */
export async function setStudentAvatar(
  studentId: string,
  avatar: Record<string, unknown> | null,
): Promise<void> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    await devMutate((data) => {
      const student = data.students.find((s) => s.id === studentId);
      if (!student) throw new Error("setStudentAvatar: student not found");
      student.avatar = avatar;
      return null;
    });
    return;
  }

  const { error } = await supabase()
    .from("students")
    .update({ avatar })
    .eq("id", studentId);
  if (error) throw new Error(`setStudentAvatar failed: ${error.message}`);
}

// ---------------------------------------------------------------------------
// 人生賽局 saves (migration-21)
// ---------------------------------------------------------------------------
// One solo save per student (class_team_id null) and one save per class team
// (class_team_id = `${roomId}:${team}`), each enforced by a partial unique
// index. updated_at is the optimistic-concurrency token: pass it back exactly
// as it was read.

/** The student's own (non-class) save, if they have started one. */
export async function getSoloLifeSave(
  studentId: string,
): Promise<LifeGameSave | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return (
      data.life_game_saves.find(
        (s) => s.student_id === studentId && s.class_team_id === null,
      ) ?? null
    );
  }

  const { data, error } = await supabase()
    .from("life_game_saves")
    .select()
    .eq("student_id", studentId)
    .is("class_team_id", null)
    .maybeSingle();
  if (error) throw new Error(`getSoloLifeSave failed: ${error.message}`);
  return (data as LifeGameSave) ?? null;
}

/** A class team's shared save, if its captain has started one. */
export async function getTeamLifeSave(
  classTeamId: string,
): Promise<LifeGameSave | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.life_game_saves.find((s) => s.class_team_id === classTeamId) ?? null;
  }

  const { data, error } = await supabase()
    .from("life_game_saves")
    .select()
    .eq("class_team_id", classTeamId)
    .maybeSingle();
  if (error) throw new Error(`getTeamLifeSave failed: ${error.message}`);
  return (data as LifeGameSave) ?? null;
}

export interface CreateLifeSaveInput {
  student_id: string;
  class_team_id: string | null;
  state: unknown;
  state_version: number;
  seed: number;
}

/**
 * Start a save. If one already exists for this student (solo) or this team
 * (class), that row is returned unchanged rather than an error: two tabs, or
 * two teammates, starting at once both end up on the same save.
 */
export async function createLifeSave(
  input: CreateLifeSaveInput,
): Promise<LifeGameSave> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const existing = data.life_game_saves.find((s) =>
        input.class_team_id === null
          ? s.student_id === input.student_id && s.class_team_id === null
          : s.class_team_id === input.class_team_id,
      );
      if (existing) return existing;
      const now = new Date().toISOString();
      const row: LifeGameSave = {
        id: randomUUID(),
        student_id: input.student_id,
        class_team_id: input.class_team_id,
        state: input.state,
        state_version: input.state_version,
        seed: input.seed,
        created_at: now,
        updated_at: now,
      };
      data.life_game_saves.push(row);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("life_game_saves")
    .insert({
      student_id: input.student_id,
      class_team_id: input.class_team_id,
      state: input.state,
      state_version: input.state_version,
      seed: input.seed,
    })
    .select()
    .single();
  if (!error && data) return data as LifeGameSave;
  // 23505 = unique_violation: someone else created it first. Return theirs.
  if (error && error.code === "23505") {
    const existing =
      input.class_team_id === null
        ? await getSoloLifeSave(input.student_id)
        : await getTeamLifeSave(input.class_team_id);
    if (existing) return existing;
  }
  throw new Error(`createLifeSave failed: ${error?.message ?? "no row returned"}`);
}

/**
 * Write a new state, but only if nobody has saved since `expectedUpdatedAt`
 * was read. Returns the updated row, or null when the save has moved on (or
 * does not exist) — the caller reloads and retries or reports a conflict.
 */
export async function updateLifeSave(
  id: string,
  state: unknown,
  expectedUpdatedAt: string,
  stateVersion?: number,
  /** Only a reset changes the seed (a new game, new rolls). */
  seed?: number,
): Promise<LifeGameSave | null> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  // Strictly later than the token it replaces, even within one millisecond,
  // so a stale writer holding the old value can never match the new row.
  const expectedMs = Date.parse(expectedUpdatedAt);
  const updatedAt = new Date(
    Number.isNaN(expectedMs) ? Date.now() : Math.max(Date.now(), expectedMs + 1),
  ).toISOString();
  const patch = {
    state,
    updated_at: updatedAt,
    ...(stateVersion === undefined ? {} : { state_version: stateVersion }),
    ...(seed === undefined ? {} : { seed }),
  };

  if (b === "dev") {
    return devMutate((data) => {
      const row = data.life_game_saves.find((s) => s.id === id);
      if (!row || row.updated_at !== expectedUpdatedAt) return null;
      Object.assign(row, patch);
      return row;
    });
  }

  const { data, error } = await supabase()
    .from("life_game_saves")
    .update(patch)
    .eq("id", id)
    .eq("updated_at", expectedUpdatedAt)
    .select()
    .maybeSingle();
  if (error) throw new Error(`updateLifeSave failed: ${error.message}`);
  return (data as LifeGameSave) ?? null;
}

/** Every team save in one class room, for its leaderboard. Scores are
 * computed from these states on the server, never taken from a client. */
export async function listLifeSavesForRoom(roomId: string): Promise<LifeGameSave[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  // Room ids are uuids. Anything else could carry LIKE wildcards (% _ *) and
  // widen the prefix match to other rooms' saves.
  if (!/^[0-9a-f-]+$/i.test(roomId)) return [];
  const prefix = `${roomId}:`;

  if (b === "dev") {
    const data = await devRead();
    return data.life_game_saves
      .filter((s) => s.class_team_id?.startsWith(prefix))
      .sort((a, b) => (a.class_team_id ?? "").localeCompare(b.class_team_id ?? ""));
  }

  const { data, error } = await supabase()
    .from("life_game_saves")
    .select()
    .like("class_team_id", `${prefix}%`)
    .order("class_team_id", { ascending: true });
  if (error) throw new Error(`listLifeSavesForRoom failed: ${error.message}`);
  return (data as LifeGameSave[]) ?? [];
}

// ---------------------------------------------------------------------------
// Task results (migration-24)
// ---------------------------------------------------------------------------

export type InsertTaskResultInput = Omit<TaskResultRow, "id" | "created_at">;

/**
 * Record one submitted attempt. The caller works out `attempt` (see
 * countTaskAttempts); when a submit at the same moment took that number
 * (migration-30's unique index), the next free one is used and returned.
 * Without migration-30 the new columns are left out; without migration-28,
 * the context.
 */
export async function insertTaskResult(
  input: InsertTaskResultInput,
): Promise<TaskResultRow> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      let attempt = input.attempt;
      while (data.task_results.some((r) => r.student_id === input.student_id && r.task_set_id === input.task_set_id && r.attempt === attempt)) attempt++;
      const row: TaskResultRow = {
        id: randomUUID(),
        ...input,
        attempt,
        created_at: new Date().toISOString(),
      };
      data.task_results.push(row);
      return row;
    });
  }

  const { context, ...rest } = input;
  let row: Record<string, unknown> = { ...rest, ...(context && context !== "course" ? { context } : {}) };
  for (let tries = 0; tries < 4; tries++) {
    const { data, error } = await supabase().from("task_results").insert(row).select().single();
    if (!error) return data as TaskResultRow;
    if (error.code === "23505") {
      row = { ...row, attempt: (row.attempt as number) + 1 };
      continue;
    }
    if (lacksMigration30(error) && ("passed" in row || "clean_first_try" in row || "elapsed_ms" in row)) {
      row = Object.fromEntries(Object.entries(row).filter(([k]) => k !== "passed" && k !== "clean_first_try" && k !== "elapsed_ms"));
      continue;
    }
    if (lacksMigration27(error) && "context" in row) {
      row = Object.fromEntries(Object.entries(row).filter(([k]) => k !== "context"));
      continue;
    }
    throw new Error(`insertTaskResult failed: ${error.message}`);
  }
  throw new Error("insertTaskResult failed: no free attempt number");
}

/** A student's task attempts, most recent first; one task set if given. */
export async function getTaskResults(
  studentId: string,
  taskSetId?: string,
): Promise<TaskResultRow[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.task_results
      .filter(
        (r) =>
          r.student_id === studentId &&
          (taskSetId === undefined || r.task_set_id === taskSetId),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  let query = supabase().from("task_results").select().eq("student_id", studentId);
  if (taskSetId !== undefined) query = query.eq("task_set_id", taskSetId);
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw new Error(`getTaskResults failed: ${error.message}`);
  return (data as TaskResultRow[]) ?? [];
}

/** How many times this student has submitted this task set. */
export async function countTaskAttempts(
  studentId: string,
  taskSetId: string,
): Promise<number> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.task_results.filter(
      (r) => r.student_id === studentId && r.task_set_id === taskSetId,
    ).length;
  }

  const { count, error } = await supabase()
    .from("task_results")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .eq("task_set_id", taskSetId);
  if (error) throw new Error(`countTaskAttempts failed: ${error.message}`);
  return count ?? 0;
}

// ---------------------------------------------------------------------------
// Daily activity / streak (migration-23)
// ---------------------------------------------------------------------------

/**
 * Count one action (a completed station task or life-game turn) on `dayISO`,
 * the YYYY-MM-DD calendar day in Asia/Taipei, computed by the caller.
 * Read-then-write, as in addPoints: two simultaneous bumps can land as one,
 * which the streak (actions > 0) does not notice. Returns the new count.
 */
export async function bumpDailyActivity(
  studentId: string,
  dayISO: string,
): Promise<number> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    return devMutate((data) => {
      const existing = data.daily_activity.find(
        (d) => d.student_id === studentId && d.day === dayISO,
      );
      if (existing) {
        existing.actions += 1;
        return existing.actions;
      }
      data.daily_activity.push({ student_id: studentId, day: dayISO, actions: 1 });
      return 1;
    });
  }

  const db = supabase();
  const { data: current, error: readError } = await db
    .from("daily_activity")
    .select("actions")
    .eq("student_id", studentId)
    .eq("day", dayISO)
    .maybeSingle();
  if (readError)
    throw new Error(`bumpDailyActivity read failed: ${readError.message}`);
  const next = (current?.actions ?? 0) + 1;
  const { error: writeError } = await db
    .from("daily_activity")
    .upsert(
      { student_id: studentId, day: dayISO, actions: next },
      { onConflict: "student_id,day" },
    );
  if (writeError)
    throw new Error(`bumpDailyActivity write failed: ${writeError.message}`);
  return next;
}

/** Days with activity on or after `sinceDayISO`, oldest first. */
export async function getDailyActivity(
  studentId: string,
  sinceDayISO: string,
): Promise<DailyActivity[]> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();

  if (b === "dev") {
    const data = await devRead();
    return data.daily_activity
      .filter((d) => d.student_id === studentId && d.day >= sinceDayISO)
      .sort((a, b) => a.day.localeCompare(b.day));
  }

  const { data, error } = await supabase()
    .from("daily_activity")
    .select()
    .eq("student_id", studentId)
    .gte("day", sinceDayISO)
    .order("day", { ascending: true });
  if (error) throw new Error(`getDailyActivity failed: ${error.message}`);
  return (data as DailyActivity[]) ?? [];
}

// ---------------------------------------------------------------------------
// Rate limits (migration-29, lib/rateLimit.ts). Counters live in Postgres so
// every server instance sees the same count. Both return null when there is
// no Supabase backend or the migration is not applied yet; the caller then
// decides what to do (lib/rateLimit.ts lets the request through and warns).
// ---------------------------------------------------------------------------

/** PostgREST / Postgres codes for a table or function that does not exist yet. */
function lacksMigration29(error: { code?: string } | null): boolean {
  return !!error && ["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? "");
}

/** The count so far in one window, or null when counters are unavailable. */
export async function rateLimitCount(key: string, windowStart: Date): Promise<number | null> {
  if (backend() !== "supabase") return null;
  const { data, error } = await supabase()
    .from("rate_limit_hits")
    .select("hits")
    .eq("key", key)
    .eq("window_start", windowStart.toISOString())
    .maybeSingle();
  if (error) {
    if (!lacksMigration29(error)) console.error("rateLimitCount failed", error.message);
    return null;
  }
  return (data as { hits: number } | null)?.hits ?? 0;
}

/** Add one to a window's count and return the new count, or null when counters are unavailable. */
export async function rateLimitHit(key: string, windowStart: Date): Promise<number | null> {
  if (backend() !== "supabase") return null;
  const { data, error } = await supabase().rpc("rate_limit_hit", {
    p_key: key,
    p_window_start: windowStart.toISOString(),
  });
  if (error) {
    if (!lacksMigration29(error)) console.error("rateLimitHit failed", error.message);
    return null;
  }
  return typeof data === "number" ? data : Number(data);
}

// ---------------------------------------------------------------------------
// Score ledger (migration-30, lib/ledger). Every function here is best
// effort for its caller: lib/ledger/server.ts catches and logs, so a ledger
// failure never breaks a submit or a turn. `undefined` means the ledger is
// unavailable (no Supabase backend in production, or migration-30 not
// applied yet).
// ---------------------------------------------------------------------------

function lacksMigration30(error: { code?: string } | null): boolean {
  return !!error && ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "");
}

/** Keep the first answer to one step of a first attempt; later ones are ignored. */
export async function recordFirstAnswer(studentId: string, taskSetId: string, stepId: string, correct: boolean): Promise<void> {
  const b = backend();
  if (b === "none") return;
  if (b === "dev") {
    await devMutate((data) => {
      const rows = (data.task_first_answers ??= []);
      if (!rows.some((r) => r.student_id === studentId && r.task_set_id === taskSetId && r.step_id === stepId)) {
        rows.push({ student_id: studentId, task_set_id: taskSetId, step_id: stepId, correct, answered_at: new Date().toISOString() });
      }
    });
    return;
  }
  const { error } = await supabase()
    .from("task_first_answers")
    .upsert({ student_id: studentId, task_set_id: taskSetId, step_id: stepId, correct }, { onConflict: "student_id,task_set_id,step_id", ignoreDuplicates: true });
  if (error && !lacksMigration30(error)) throw new Error(`recordFirstAnswer failed: ${error.message}`);
}

/** The first recorded answers of a student's first attempt, by step id. */
export async function getFirstAnswers(studentId: string, taskSetId: string): Promise<Map<string, boolean>> {
  const b = backend();
  if (b === "none") return new Map();
  if (b === "dev") {
    const data = await devRead();
    return new Map((data.task_first_answers ?? []).filter((r) => r.student_id === studentId && r.task_set_id === taskSetId).map((r) => [r.step_id, r.correct]));
  }
  const { data, error } = await supabase().from("task_first_answers").select("step_id, correct").eq("student_id", studentId).eq("task_set_id", taskSetId);
  if (error) {
    if (lacksMigration30(error)) return new Map();
    throw new Error(`getFirstAnswers failed: ${error.message}`);
  }
  return new Map(((data ?? []) as { step_id: string; correct: boolean }[]).map((r) => [r.step_id, r.correct]));
}

export interface LedgerWhen {
  earnedAt: string;
  day: string;
  weekStart: string;
}

/** true: counts. false: past the day's cap. null: already cleared. undefined: no ledger. */
export async function ledgerStationClear(studentId: string, ref: string, when: LedgerWhen, cap: number): Promise<boolean | null | undefined> {
  const b = backend();
  if (b === "none") return undefined;
  if (b === "dev") {
    return devMutate((data) => {
      const rows = (data.score_events ??= []);
      if (rows.some((e) => e.student_id === studentId && e.kind === "station_clear" && e.ref === ref)) return null;
      const counts = rows.filter((e) => e.student_id === studentId && e.kind === "station_clear" && e.day === when.day && e.counts).length < cap;
      rows.push({ student_id: studentId, kind: "station_clear", ref, earned_at: when.earnedAt, week_start: when.weekStart, day: when.day, counts });
      return counts;
    });
  }
  const { data, error } = await supabase().rpc("ledger_station_clear", {
    p_student: studentId,
    p_ref: ref,
    p_earned_at: when.earnedAt,
    p_day: when.day,
    p_week_start: when.weekStart,
    p_cap: cap,
  });
  if (error) {
    if (lacksMigration30(error)) return undefined;
    throw new Error(`ledgerStationClear failed: ${error.message}`);
  }
  return data === null ? null : Boolean(data);
}

/** true: a new 徽章. false: already had it. undefined: no ledger. */
export async function ledgerBadge(studentId: string, badgeId: string, when: LedgerWhen): Promise<boolean | undefined> {
  const b = backend();
  if (b === "none") return undefined;
  if (b === "dev") {
    return devMutate((data) => {
      const events = (data.score_events ??= []);
      const badges = (data.student_badges ??= []);
      if (!events.some((e) => e.student_id === studentId && e.kind === "milestone" && e.ref === badgeId)) {
        events.push({ student_id: studentId, kind: "milestone", ref: badgeId, earned_at: when.earnedAt, week_start: when.weekStart, day: when.day, counts: false });
      }
      if (badges.some((x) => x.student_id === studentId && x.badge_id === badgeId)) return false;
      badges.push({ student_id: studentId, badge_id: badgeId, earned_at: when.earnedAt, seen_at: null });
      return true;
    });
  }
  const { data, error } = await supabase().rpc("ledger_badge", {
    p_student: studentId,
    p_badge: badgeId,
    p_earned_at: when.earnedAt,
    p_day: when.day,
    p_week_start: when.weekStart,
  });
  if (error) {
    if (lacksMigration30(error)) return undefined;
    throw new Error(`ledgerBadge failed: ${error.message}`);
  }
  return Boolean(data);
}

/** The student's latest reset, null for none, undefined when the ledger is unavailable. */
export async function lastResetAt(studentId: string): Promise<Date | null | undefined> {
  const b = backend();
  if (b === "none") return undefined;
  if (b === "dev") {
    const data = await devRead();
    const last = (data.score_events ?? []).filter((e) => e.student_id === studentId && e.kind === "reset").map((e) => e.earned_at).sort().pop();
    return last ? new Date(last) : null;
  }
  const { data, error } = await supabase()
    .from("score_events")
    .select("earned_at")
    .eq("student_id", studentId)
    .eq("kind", "reset")
    .order("earned_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    if (lacksMigration30(error)) return undefined;
    throw new Error(`lastResetAt failed: ${error.message}`);
  }
  return data ? new Date((data as { earned_at: string }).earned_at) : null;
}

export async function insertResetEvent(studentId: string, when: LedgerWhen): Promise<void> {
  const b = backend();
  if (b === "none") return;
  const row: ScoreEvent = { student_id: studentId, kind: "reset", ref: "life", earned_at: when.earnedAt, week_start: when.weekStart, day: when.day, counts: false };
  if (b === "dev") {
    await devMutate((data) => {
      (data.score_events ??= []).push(row);
    });
    return;
  }
  const { error } = await supabase().from("score_events").insert(row);
  if (error && !lacksMigration30(error)) throw new Error(`insertResetEvent failed: ${error.message}`);
}

/** The 徽章 a student has, oldest first. */
export async function getStudentBadges(studentId: string): Promise<StudentBadge[]> {
  const b = backend();
  if (b === "none") return [];
  if (b === "dev") {
    const data = await devRead();
    return (data.student_badges ?? []).filter((x) => x.student_id === studentId).sort((a, c) => a.earned_at.localeCompare(c.earned_at));
  }
  const { data, error } = await supabase().from("student_badges").select().eq("student_id", studentId).order("earned_at");
  if (error) {
    if (lacksMigration30(error)) return [];
    throw new Error(`getStudentBadges failed: ${error.message}`);
  }
  return (data as StudentBadge[]) ?? [];
}

/**
 * The student's 徽章 whose notice is not opened yet, oldest first. Empty
 * when migration-30 or -31 (seen_at) is not applied: no notice, no error.
 */
export async function getUnseenBadges(studentId: string): Promise<StudentBadge[]> {
  const b = backend();
  if (b === "none") return [];
  if (b === "dev") {
    const data = await devRead();
    return (data.student_badges ?? []).filter((x) => x.student_id === studentId && x.seen_at === null).sort((a, c) => a.earned_at.localeCompare(c.earned_at));
  }
  const { data, error } = await supabase().from("student_badges").select("student_id, badge_id, earned_at, seen_at").eq("student_id", studentId).is("seen_at", null).order("earned_at");
  if (error) {
    if (lacksMigration30(error)) return [];
    throw new Error(`getUnseenBadges failed: ${error.message}`);
  }
  return (data as StudentBadge[]) ?? [];
}

/** The notice for this 徽章 was opened: it never shows again. */
export async function markBadgeSeen(studentId: string, badgeId: string): Promise<void> {
  const b = backend();
  if (b === "none") return;
  const at = new Date().toISOString();
  if (b === "dev") {
    await devMutate((data) => {
      const row = (data.student_badges ?? []).find((x) => x.student_id === studentId && x.badge_id === badgeId);
      if (row && !row.seen_at) row.seen_at = at;
    });
    return;
  }
  const { error } = await supabase().from("student_badges").update({ seen_at: at }).eq("student_id", studentId).eq("badge_id", badgeId).is("seen_at", null);
  if (error && !lacksMigration30(error)) throw new Error(`markBadgeSeen failed: ${error.message}`);
}

// ---------------------------------------------------------------------------
// 組隊 (migration-31, lib/groups). Every route checks membership itself
// (lib/groups/server.ts requireGroupMember) before it calls any of these.
// GroupsUnavailable: no Supabase backend in production, or migration-31
// not applied yet; the pages then say 組隊還沒開放.
// ---------------------------------------------------------------------------

export class GroupsUnavailableError extends Error {
  constructor() {
    super("groups unavailable (migration-31 not applied?)");
  }
}

function lacksMigration31(error: { code?: string } | null): boolean {
  return !!error && ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "");
}

function groupsFail(what: string, error: { code?: string; message: string }): never {
  if (lacksMigration31(error)) throw new GroupsUnavailableError();
  throw new Error(`${what} failed: ${error.message}`);
}

function groupsBackend(): "dev" | "supabase" {
  const b = backend();
  if (b === "none") throw new GroupsUnavailableError();
  return b;
}

const activeIn = (m: GroupMemberRow) => m.left_at === null;

function devKindCount(data: DevData, studentId: string, kind: GroupRow["kind"]): number {
  const groups = data.groups ?? [];
  return (data.group_members ?? []).filter((m) => m.student_id === studentId && activeIn(m) && groups.some((g) => g.id === m.group_id && g.archived_at === null && g.kind === kind)).length;
}

/** The new group's id, or why not (limit_owned | limit_class | limit_friends | code_taken). */
export async function createGroupRow(studentId: string, code: string, name: string, kind: GroupRow["kind"], nickname: string): Promise<string> {
  if (groupsBackend() === "dev") {
    return devMutate((data) => {
      const groups = (data.groups ??= []);
      const members = (data.group_members ??= []);
      if (groups.filter((g) => g.owner_student_id === studentId && g.archived_at === null).length >= 3) return "limit_owned";
      if (devKindCount(data, studentId, kind) >= (kind === "class" ? 1 : 2)) return kind === "class" ? "limit_class" : "limit_friends";
      if (groups.some((g) => g.join_code === code)) return "code_taken";
      const now = new Date().toISOString();
      const id = randomUUID();
      groups.push({ id, join_code: code, name, kind, owner_student_id: studentId, max_members: 30, board_enabled: false, created_at: now, archived_at: null });
      members.push({ group_id: id, student_id: studentId, role: "owner", nickname, joined_at: now, left_at: null, board_opt_out: false, joined_via: null });
      return id;
    });
  }
  const { data, error } = await supabase().rpc("group_create", { p_student: studentId, p_code: code, p_name: name, p_kind: kind, p_nickname: nickname });
  if (error) groupsFail("createGroupRow", error);
  return String(data);
}

export async function joinGroupRow(groupId: string, studentId: string, nickname: string, via: NonNullable<GroupMemberRow["joined_via"]>): Promise<string> {
  if (groupsBackend() === "dev") {
    return devMutate((data) => {
      const g = (data.groups ?? []).find((x) => x.id === groupId);
      if (!g || g.archived_at !== null) return "archived";
      const members = (data.group_members ??= []);
      const m = members.find((x) => x.group_id === groupId && x.student_id === studentId);
      if (m && activeIn(m)) return "already";
      if (m && m.role === "removed") return "removed";
      if (members.filter((x) => x.group_id === groupId && activeIn(x)).length >= g.max_members) return "full";
      if (devKindCount(data, studentId, g.kind) >= (g.kind === "class" ? 1 : 2)) return g.kind === "class" ? "limit_class" : "limit_friends";
      if (members.some((x) => x.group_id === groupId && activeIn(x) && x.nickname.toLowerCase() === nickname.toLowerCase())) return "nickname_taken";
      const row: GroupMemberRow = { group_id: groupId, student_id: studentId, role: "member", nickname, joined_at: new Date().toISOString(), left_at: null, board_opt_out: false, joined_via: via };
      if (m) Object.assign(m, row);
      else members.push(row);
      return "joined";
    });
  }
  const { data, error } = await supabase().rpc("group_join", { p_group: groupId, p_student: studentId, p_nickname: nickname, p_via: via });
  if (error) groupsFail("joinGroupRow", error);
  return String(data);
}

export async function getGroupById(id: string): Promise<GroupRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  if (groupsBackend() === "dev") return (await devRead()).groups?.find((g) => g.id === id) ?? null;
  const { data, error } = await supabase().from("groups").select().eq("id", id).maybeSingle();
  if (error) groupsFail("getGroupById", error);
  return (data as GroupRow | null) ?? null;
}

export async function getGroupByCode(code: string): Promise<GroupRow | null> {
  if (groupsBackend() === "dev") return (await devRead()).groups?.find((g) => g.join_code === code) ?? null;
  const { data, error } = await supabase().from("groups").select().eq("join_code", code).maybeSingle();
  if (error) groupsFail("getGroupByCode", error);
  return (data as GroupRow | null) ?? null;
}

/** The group's current members, oldest first. */
export async function listGroupMembers(groupId: string): Promise<GroupMemberRow[]> {
  if (groupsBackend() === "dev") {
    return ((await devRead()).group_members ?? []).filter((m) => m.group_id === groupId && activeIn(m)).sort((a, b) => a.joined_at.localeCompare(b.joined_at));
  }
  const { data, error } = await supabase().from("group_members").select().eq("group_id", groupId).is("left_at", null).order("joined_at");
  if (error) groupsFail("listGroupMembers", error);
  return (data as GroupMemberRow[]) ?? [];
}

/** The student's own row in a group, current or not (to tell a removed student so). */
export async function getGroupMemberRow(groupId: string, studentId: string): Promise<GroupMemberRow | null> {
  if (groupsBackend() === "dev") return ((await devRead()).group_members ?? []).find((m) => m.group_id === groupId && m.student_id === studentId) ?? null;
  const { data, error } = await supabase().from("group_members").select().eq("group_id", groupId).eq("student_id", studentId).maybeSingle();
  if (error) groupsFail("getGroupMemberRow", error);
  return (data as GroupMemberRow | null) ?? null;
}

export async function countGroupMembers(groupId: string): Promise<number> {
  if (groupsBackend() === "dev") return ((await devRead()).group_members ?? []).filter((m) => m.group_id === groupId && activeIn(m)).length;
  const { count, error } = await supabase().from("group_members").select("student_id", { count: "exact", head: true }).eq("group_id", groupId).is("left_at", null);
  if (error) groupsFail("countGroupMembers", error);
  return count ?? 0;
}

/** The student's current memberships in open groups, with their groups. */
export async function listMyGroups(studentId: string): Promise<{ group: GroupRow; member: GroupMemberRow }[]> {
  if (groupsBackend() === "dev") {
    const data = await devRead();
    return (data.group_members ?? [])
      .filter((m) => m.student_id === studentId && activeIn(m))
      .flatMap((member) => {
        const group = (data.groups ?? []).find((g) => g.id === member.group_id && g.archived_at === null);
        return group ? [{ group, member }] : [];
      });
  }
  const { data, error } = await supabase().from("group_members").select("*, groups!inner(*)").eq("student_id", studentId).is("left_at", null).is("groups.archived_at", null).order("joined_at");
  if (error) groupsFail("listMyGroups", error);
  return ((data ?? []) as (GroupMemberRow & { groups: GroupRow })[]).map(({ groups, ...member }) => ({ group: groups, member }));
}

/** Update one current member's row; false when there is no such member (or a nickname clash). */
export async function updateGroupMember(groupId: string, studentId: string, patch: Partial<Pick<GroupMemberRow, "nickname" | "left_at" | "role" | "board_opt_out">>): Promise<boolean> {
  if (groupsBackend() === "dev") {
    return devMutate((data) => {
      const members = data.group_members ?? [];
      const m = members.find((x) => x.group_id === groupId && x.student_id === studentId && activeIn(x));
      if (!m) return false;
      if (patch.nickname && members.some((x) => x !== m && x.group_id === groupId && activeIn(x) && x.nickname.toLowerCase() === patch.nickname!.toLowerCase())) return false;
      Object.assign(m, patch);
      return true;
    });
  }
  const { data, error } = await supabase().from("group_members").update(patch).eq("group_id", groupId).eq("student_id", studentId).is("left_at", null).select("student_id");
  if (error) {
    if (error.code === "23505") return false;
    groupsFail("updateGroupMember", error);
  }
  return ((data as unknown[]) ?? []).length > 0;
}

/** Give the group a new 組隊碼; false when the code is taken. */
export async function setGroupCode(groupId: string, code: string): Promise<boolean> {
  if (groupsBackend() === "dev") {
    return devMutate((data) => {
      const groups = data.groups ?? [];
      if (groups.some((g) => g.join_code === code)) return false;
      const g = groups.find((x) => x.id === groupId);
      if (g) g.join_code = code;
      return !!g;
    });
  }
  const { error } = await supabase().from("groups").update({ join_code: code }).eq("id", groupId);
  if (error) {
    if (error.code === "23505") return false;
    groupsFail("setGroupCode", error);
  }
  return true;
}

/** Phase H: the owner turns the in-app weekly board on or off (groups.board_enabled, migration-31). */
export async function setGroupBoard(groupId: string, on: boolean): Promise<void> {
  if (groupsBackend() === "dev") {
    await devMutate((data) => {
      const g = (data.groups ?? []).find((x) => x.id === groupId);
      if (g) g.board_enabled = on;
    });
    return;
  }
  const { error } = await supabase().from("groups").update({ board_enabled: on }).eq("id", groupId);
  if (error) groupsFail("setGroupBoard", error);
}

/**
 * The week's counted station clears and 徽章 per student, for the in-app
 * board (Phase H). The same rows scripts/board-card.ts reads: counted
 * station_clear events of the week, and badges earned inside it. Empty
 * without migration-30.
 */
export async function weekLedger(studentIds: readonly string[], week: string, start: Date, end: Date): Promise<{ clears: Map<string, number>; badges: Map<string, string[]> }> {
  const clears = new Map<string, number>();
  const badges = new Map<string, string[]>();
  if (studentIds.length === 0) return { clears, badges };
  let events: { student_id: string }[] = [];
  let earned: { student_id: string; badge_id: string }[] = [];
  if (groupsBackend() === "dev") {
    const data = await devRead();
    const ids = new Set(studentIds);
    events = (data.score_events ?? []).filter((e) => ids.has(e.student_id) && e.kind === "station_clear" && e.counts && e.week_start === week);
    earned = (data.student_badges ?? []).filter((b) => ids.has(b.student_id) && b.earned_at >= start.toISOString() && b.earned_at < end.toISOString());
  } else {
    const [ev, bd] = await Promise.all([
      supabase().from("score_events").select("student_id").in("student_id", [...studentIds]).eq("kind", "station_clear").eq("counts", true).eq("week_start", week),
      supabase().from("student_badges").select("student_id, badge_id").in("student_id", [...studentIds]).gte("earned_at", start.toISOString()).lt("earned_at", end.toISOString()),
    ]);
    if (ev.error && !lacksMigration30(ev.error)) throw new Error(`weekLedger failed: ${ev.error.message}`);
    if (bd.error && !lacksMigration30(bd.error)) throw new Error(`weekLedger failed: ${bd.error.message}`);
    events = (ev.data ?? []) as typeof events;
    earned = (bd.data ?? []) as typeof earned;
  }
  for (const e of events) clears.set(e.student_id, (clears.get(e.student_id) ?? 0) + 1);
  for (const b of earned) badges.set(b.student_id, [...(badges.get(b.student_id) ?? []), b.badge_id]);
  return { clears, badges };
}

export async function archiveGroupRow(groupId: string): Promise<void> {
  const at = new Date().toISOString();
  if (groupsBackend() === "dev") {
    await devMutate((data) => {
      const g = (data.groups ?? []).find((x) => x.id === groupId);
      if (g && g.archived_at === null) g.archived_at = at;
    });
    return;
  }
  const { error } = await supabase().from("groups").update({ archived_at: at }).eq("id", groupId).is("archived_at", null);
  if (error) groupsFail("archiveGroupRow", error);
}

// ---------------------------------------------------------------------------
// 組隊 reports (migration-32, master fix Phase F3). Read only for the
// reporter themself: the owner never learns who reported.
// ---------------------------------------------------------------------------

/** Keep a member's report; "unavailable" when migration-32 is not applied yet. */
export async function reportGroupRow(groupId: string, studentId: string, name: string): Promise<"ok" | "unavailable"> {
  if (groupsBackend() === "dev") {
    await devMutate((data) => {
      const reports = (data.group_reports ??= []);
      if (!reports.some((r) => r.group_id === groupId && r.reporter_student_id === studentId)) {
        reports.push({ group_id: groupId, reporter_student_id: studentId, name, created_at: new Date().toISOString() });
      }
    });
    return "ok";
  }
  const { error } = await supabase()
    .from("group_reports")
    .upsert({ group_id: groupId, reporter_student_id: studentId, name }, { onConflict: "group_id,reporter_student_id", ignoreDuplicates: true });
  if (error) {
    if (lacksMigration31(error)) return "unavailable";
    throw new Error(`reportGroupRow failed: ${error.message}`);
  }
  return "ok";
}

/** The groups this student reported (their names are hidden for them). Empty without migration-32. */
export async function reportedGroupIds(studentId: string): Promise<Set<string>> {
  if (groupsBackend() === "dev") {
    return new Set(((await devRead()).group_reports ?? []).filter((r) => r.reporter_student_id === studentId).map((r) => r.group_id));
  }
  const { data, error } = await supabase().from("group_reports").select("group_id").eq("reporter_student_id", studentId);
  if (error) {
    if (lacksMigration31(error)) return new Set();
    throw new Error(`reportedGroupIds failed: ${error.message}`);
  }
  return new Set(((data ?? []) as { group_id: string }[]).map((r) => r.group_id));
}

// ---------------------------------------------------------------------------
// Product events (migration-36, user-flow spec Phase A)
// ---------------------------------------------------------------------------
/** Before migration-36 there is no table: events are dropped quietly. */
function lacksMigration36(error: { code?: string } | null): boolean {
  return !!error && ["42P01", "PGRST205"].includes(error.code ?? "");
}
let warned36 = false;

/**
 * Write one event. Never throws for a missing table (the event is dropped
 * with one warning) so a page or route never fails because of the log.
 * Returns false when nothing was stored.
 */
export async function insertProductEvent(e: Omit<ProductEvent, "id" | "created_at"> & { created_at?: string }): Promise<boolean> {
  const b = backend();
  if (b === "none") return false;
  const row = { ...e, created_at: e.created_at ?? new Date().toISOString() };
  if (b === "dev") {
    await devMutate((data) => {
      data.product_events.push({ id: data.product_events.length + 1, ...row });
    });
    return true;
  }
  const { error } = await supabase().from("product_events").insert(row);
  if (lacksMigration36(error)) {
    if (!warned36) console.warn("[events] no product_events table (is migration-36 applied?): events are dropped");
    warned36 = true;
    return false;
  }
  if (error) throw new Error(`insertProductEvent failed: ${error.message}`);
  return true;
}

/** Dev store only (scripts/funnel-report.ts reads Supabase itself): every event, oldest first. */
export async function devProductEvents(): Promise<ProductEvent[]> {
  if (backend() !== "dev") return [];
  return (await devRead()).product_events;
}

// ---------------------------------------------------------------------------
// Home preference (migration-37, user-flow spec Phase E)
// ---------------------------------------------------------------------------
function lacksMigration37(error: { code?: string } | null): boolean {
  return !!error && ["42703", "PGRST204"].includes(error.code ?? "");
}

/** Set where a student lands. "unavailable" before migration-37. */
export async function setStudentHome(studentId: string, home: StudentHome): Promise<"ok" | "not_found" | "unavailable"> {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  if (b === "dev") {
    return devMutate((data) => {
      const st = data.students.find((x) => x.id === studentId);
      if (!st) return "not_found" as const;
      st.home = home;
      return "ok" as const;
    });
  }
  const { data, error } = await supabase().from("students").update({ home }).eq("id", studentId).select("id");
  if (lacksMigration37(error)) return "unavailable";
  if (error) throw new Error(`setStudentHome failed: ${error.message}`);
  return data && data.length ? "ok" : "not_found";
}

// ---------------------------------------------------------------------------
// Care pilot sessions (migration-38, docs/care-pilot.md section 4)
// ---------------------------------------------------------------------------
/** A session the 社工 opens. No label, no name of the home: only what is here (4.1). */
export interface CareSessionRow {
  id: string;
  code: string;
  host_student_id: string;
  audience: "default" | "care";
  playlist: string;
  status: "open" | "ended";
  created_at: string;
  last_active_at: string;
  ended_at: string | null;
}

/** A player: a nickname, two rounds of answer indexes, the step reached, times (4.4). Nothing else. */
export interface CarePlayerRow {
  id: string;
  session_id: string;
  nickname: string;
  pre: number[] | null;
  post: number[] | null;
  step: string;
  joined_at: string;
  updated_at: string;
  finished_at: string | null;
}

/** One tap on 這是什麼意思？: the session and the step, no player (4.5). */
export interface CareHelpRow {
  session_id: string;
  step: string;
  at: string;
}

/** Before migration-38 the tables are missing: the session pages say so instead of failing. */
export class CareUnavailableError extends Error {
  constructor() {
    super("care sessions need migration-38");
  }
}
function lacksMigration38(error: { code?: string } | null): boolean {
  return !!error && ["42P01", "PGRST205", "42703", "PGRST204"].includes(error.code ?? "");
}
function careFail(error: { code?: string; message: string } | null, label: string): never {
  if (lacksMigration38(error)) throw new CareUnavailableError();
  throw new Error(`${label} failed: ${error?.message}`);
}
function careDev(data: DevData) {
  data.care_sessions = data.care_sessions ?? [];
  data.care_players = data.care_players ?? [];
  data.care_help_taps = data.care_help_taps ?? [];
  return { sessions: data.care_sessions, players: data.care_players, taps: data.care_help_taps };
}
function careBackend(): "supabase" | "dev" {
  const b = backend();
  if (b === "none") throw new BackendNotConfiguredError();
  return b;
}

/** A new session; null when the code was taken (the caller draws another). */
export async function insertCareSession(row: Pick<CareSessionRow, "code" | "host_student_id" | "audience" | "playlist">): Promise<CareSessionRow | null> {
  const now = new Date().toISOString();
  if (careBackend() === "dev") {
    return devMutate((data) => {
      const { sessions } = careDev(data);
      if (sessions.some((x) => x.code === row.code)) return null;
      const made: CareSessionRow = { id: randomUUID(), ...row, status: "open", created_at: now, last_active_at: now, ended_at: null };
      sessions.push(made);
      return made;
    });
  }
  const { data, error } = await supabase().from("care_sessions").insert(row).select().single();
  if (error?.code === "23505") return null;
  if (error) careFail(error, "insertCareSession");
  return data as CareSessionRow;
}

export async function getCareSessionByCode(code: string): Promise<CareSessionRow | null> {
  if (careBackend() === "dev") return careDev(await devRead()).sessions.find((x) => x.code === code) ?? null;
  const { data, error } = await supabase().from("care_sessions").select("*").eq("code", code).maybeSingle();
  if (error) careFail(error, "getCareSessionByCode");
  return (data as CareSessionRow | null) ?? null;
}

export async function getCareSession(id: string): Promise<CareSessionRow | null> {
  if (careBackend() === "dev") return careDev(await devRead()).sessions.find((x) => x.id === id) ?? null;
  const { data, error } = await supabase().from("care_sessions").select("*").eq("id", id).maybeSingle();
  if (error) careFail(error, "getCareSession");
  return (data as CareSessionRow | null) ?? null;
}

export async function listCareSessionsForHost(hostId: string): Promise<CareSessionRow[]> {
  if (careBackend() === "dev") return careDev(await devRead()).sessions.filter((x) => x.host_student_id === hostId);
  const { data, error } = await supabase().from("care_sessions").select("*").eq("host_student_id", hostId).order("created_at", { ascending: false }).limit(20);
  if (error) careFail(error, "listCareSessionsForHost");
  return (data as CareSessionRow[]) ?? [];
}

/** Ends a session for its host: no new joins. False when it is not theirs. */
export async function endCareSession(id: string, hostId: string): Promise<boolean> {
  const now = new Date().toISOString();
  if (careBackend() === "dev") {
    return devMutate((data) => {
      const s = careDev(data).sessions.find((x) => x.id === id && x.host_student_id === hostId);
      if (!s) return false;
      s.status = "ended";
      s.ended_at = now;
      return true;
    });
  }
  const { data, error } = await supabase().from("care_sessions").update({ status: "ended", ended_at: now }).eq("id", id).eq("host_student_id", hostId).select("id");
  if (error) careFail(error, "endCareSession");
  return !!data?.length;
}

export async function touchCareSession(id: string): Promise<void> {
  const now = new Date().toISOString();
  if (careBackend() === "dev") {
    await devMutate((data) => {
      const s = careDev(data).sessions.find((x) => x.id === id);
      if (s) s.last_active_at = now;
    });
    return;
  }
  const { error } = await supabase().from("care_sessions").update({ last_active_at: now }).eq("id", id);
  if (error) careFail(error, "touchCareSession");
}

export async function listCarePlayers(sessionId: string): Promise<CarePlayerRow[]> {
  if (careBackend() === "dev") return careDev(await devRead()).players.filter((x) => x.session_id === sessionId);
  const { data, error } = await supabase().from("care_players").select("*").eq("session_id", sessionId);
  if (error) careFail(error, "listCarePlayers");
  return (data as CarePlayerRow[]) ?? [];
}

export async function insertCarePlayer(sessionId: string, nickname: string): Promise<CarePlayerRow> {
  const now = new Date().toISOString();
  if (careBackend() === "dev") {
    return devMutate((data) => {
      const row: CarePlayerRow = { id: randomUUID(), session_id: sessionId, nickname, pre: null, post: null, step: "pre", joined_at: now, updated_at: now, finished_at: null };
      careDev(data).players.push(row);
      return row;
    });
  }
  const { data, error } = await supabase().from("care_players").insert({ session_id: sessionId, nickname }).select().single();
  if (error) careFail(error, "insertCarePlayer");
  return data as CarePlayerRow;
}

export async function getCarePlayer(id: string): Promise<CarePlayerRow | null> {
  if (careBackend() === "dev") return careDev(await devRead()).players.find((x) => x.id === id) ?? null;
  const { data, error } = await supabase().from("care_players").select("*").eq("id", id).maybeSingle();
  if (error) careFail(error, "getCarePlayer");
  return (data as CarePlayerRow | null) ?? null;
}

export async function updateCarePlayer(id: string, patch: Partial<Pick<CarePlayerRow, "step" | "pre" | "post" | "finished_at">>): Promise<CarePlayerRow | null> {
  const now = new Date().toISOString();
  if (careBackend() === "dev") {
    return devMutate((data) => {
      const p = careDev(data).players.find((x) => x.id === id);
      if (!p) return null;
      Object.assign(p, patch, { updated_at: now });
      return p;
    });
  }
  const { data, error } = await supabase().from("care_players").update({ ...patch, updated_at: now }).eq("id", id).select().maybeSingle();
  if (error) careFail(error, "updateCarePlayer");
  return (data as CarePlayerRow | null) ?? null;
}

export async function insertCareHelpTap(sessionId: string, step: string): Promise<void> {
  const at = new Date().toISOString();
  if (careBackend() === "dev") {
    await devMutate((data) => {
      careDev(data).taps.push({ session_id: sessionId, step, at });
    });
    return;
  }
  const { error } = await supabase().from("care_help_taps").insert({ session_id: sessionId, step });
  if (error) careFail(error, "insertCareHelpTap");
}

export async function listCareHelpSteps(sessionId: string): Promise<string[]> {
  if (careBackend() === "dev") return careDev(await devRead()).taps.filter((x) => x.session_id === sessionId).map((x) => x.step);
  const { data, error } = await supabase().from("care_help_taps").select("step").eq("session_id", sessionId);
  if (error) careFail(error, "listCareHelpSteps");
  return ((data as { step: string }[]) ?? []).map((x) => x.step);
}
