import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccessCodeReveal from "@/components/AccessCodeReveal";
import LinkGoogleAccount from "@/components/LinkGoogleAccount";
import { feedbackFrom } from "@/components/home/HomePage";
import { isGoogleAuthConfigured } from "@/lib/supabaseAuth";
import ModeToggle from "@/components/ModeToggle";
import { FLOW_V2 } from "@/lib/flags";
import SignOutButton from "@/components/SignOutButton";
import { ResetGame } from "@/components/settings/ResetGame";
import TourMenuButton from "@/components/shell/TourMenuButton";
import { PageFrame, PageHeader } from "@/components/page/Page";
import { Button } from "@/components/ui/Button";
import st from "@/components/settings/settings.module.css";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "設定" };

/**
 * 設定, from 狀態 (06 E8.7). The rows the older settings menu had, as a
 * list, plus the Google link (it lived on the older home; its ?linked
 * result lands here). No sound or vibration switches: v1 has neither (E13).
 */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ linked?: string; linked_error?: string }>;
}) {
  const feedback = feedbackFrom(await searchParams);
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup");
  return (
    <PageFrame>
      <PageHeader title="設定" />
      <ul className={st.list}>
        {student.access_code ? (
          <Row title="存取碼" hint="換一台裝置時，用它登入">
            <AccessCodeReveal code={student.access_code} />
          </Row>
        ) : null}
        <Row title="使用說明" hint="再看一次每個部分怎麼用">
          <TourMenuButton />
        </Row>
        <Row title="組隊與徽章" hint="和同學、朋友組隊，看你拿到的徽章">
          <Button variant="secondary" href="/groups">
            打開
          </Button>
        </Row>
        <Row title="人生模擬" hint="從 16 歲重新開始。路線的進度不受影響">
          <ResetGame />
        </Row>
        {isGoogleAuthConfigured() ? (
          <Row title="Google 帳號" hint="連結之後，用 Google 登入，不必記代碼">
            <LinkGoogleAccount googleEmail={student.google_email} feedback={feedback} />
          </Row>
        ) : null}
        {/* 06 G0: one mode; the switch goes with the flag. */}
        {FLOW_V2 ? null : (
          <Row title="學習模式">
            <ModeToggle signedIn placement="page" stay />
          </Row>
        )}
        <Row title="登出" hint="換別的帳號，或在共用的電腦上離開">
          <SignOutButton />
        </Row>
      </ul>
    </PageFrame>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <li className={st.row}>
      <div>
        <p className={st.title}>{title}</p>
        {hint ? <p className={st.hint}>{hint}</p> : null}
      </div>
      <div className={st.control}>{children}</div>
    </li>
  );
}
