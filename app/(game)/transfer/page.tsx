import { redirect } from "next/navigation";
import { getCurrentStudent } from "@/lib/session";

/**
 * 轉乘站 now sit on the one 路線 page (master fix Phase H, D20): the list is
 * under the courses, on /map inside the app and on /lines outside it. The
 * old address keeps working. Each station is still /transfer/<id>.
 */
export default async function TransferListPage() {
  const student = await getCurrentStudent().catch(() => null);
  redirect(student ? "/map#transfer" : "/lines#transfer");
}
