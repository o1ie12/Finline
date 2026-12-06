import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccessCodeReveal from "@/components/AccessCodeReveal";
import { LearnCard } from "@/components/LearnCard";
import { PageFrame, PageHeader } from "@/components/page/Page";
import { Button } from "@/components/ui/Button";
import st from "@/components/settings/settings.module.css";
import { getStudentByCode } from "@/lib/db";
import { getCurrentStudent, readAccessCode } from "@/lib/session";

export const metadata: Metadata = { title: "存取碼", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * The student's own code (master fix Phase G1). The database keeps only a
 * hash, so the code shown is the one this device signed in with: the code
 * cookie, shown only when it still resolves to the signed-in student. A
 * device signed in by Google has no code to show.
 */
export default async function CodePage() {
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup?next=/settings/code");
  const cookieCode = await readAccessCode();
  const owner = cookieCode ? await getStudentByCode(cookieCode).catch(() => null) : null;
  const code = owner && owner.id === student.id ? cookieCode : null;
  return (
    <PageFrame>
      <PageHeader title="存取碼" intro="換一台手機或電腦時，用它登入。別給別人看，也別貼到群組。" />
      <ul className={st.list}>
        <li className={st.row}>
          {code ? (
            <div>
              <AccessCodeReveal code={code} />
              <LearnCard name={student.name} code={code} />
            </div>
          ) : (
            <p className={st.hint}>這台裝置是用 Google 登入的，所以這裡看不到代碼。用 Google 登入就不必記代碼；想要一組新的，回設定按「換一組代碼」。</p>
          )}
        </li>
      </ul>
      <div className="mt-6">
        <Button variant="secondary" href="/settings">
          回到設定
        </Button>
      </div>
    </PageFrame>
  );
}
