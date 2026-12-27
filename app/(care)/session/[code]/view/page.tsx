import { notFound } from "next/navigation";
import SessionView from "@/components/care/SessionView";
import { normalizeAccessCode } from "@/lib/accessCode";

/** The 社工 view (docs/care-pilot.md 4.6). The API checks the host. */
export default async function ViewPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = normalizeAccessCode(code);
  if (clean.length !== 6) notFound();
  return <SessionView code={clean} />;
}
