import { NextResponse } from "next/server";
import { classExportCsv, requireGroupMember } from "@/lib/groups/server";
import { getCurrentStudent } from "@/lib/session";
import { groupsGuard, notFound } from "../../_respond";

export const runtime = "nodejs";

/**
 * GET: the class group's 前測/後測 by nickname, as a CSV download (master fix
 * Phase G3). Only the owner of a class group; everyone else gets the same
 * 404 as a group that does not exist.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return groupsGuard("group export", async () => {
    const m = await requireGroupMember(await getCurrentStudent(), id);
    const csv = m ? await classExportCsv(m) : null;
    if (!csv) return notFound();
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="finline-class-before-after.csv"; filename*=UTF-8''${encodeURIComponent("錢途-班級前後測.csv")}`,
        "Cache-Control": "no-store",
      },
    });
  });
}
