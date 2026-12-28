import Link from "next/link";
import HostForm from "@/components/care/HostForm";
import { getCurrentStudent } from "@/lib/session";
import { canHostCare } from "@/lib/care/hosts";
import s from "@/components/care/care.module.css";

/** Opening a session (docs/care-pilot.md 6.1): a signed-in account on CARE_HOSTS only. */
export default async function HostPage() {
  const student = await getCurrentStudent();
  if (!student) {
    return (
      <div className={s.screen}>
        <main id="content" className={s.body}>
          <h1 className={s.title}>開場次要先登入</h1>
          <p className={s.text}>用老師帳號登入之後，會回到這一頁。</p>
          <Link className={s.primary} style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }} href="/signup?next=/session/host">
            登入
          </Link>
          <Link className={s.help} href="/session/guide">
            場次說明
          </Link>
        </main>
      </div>
    );
  }
  if (!canHostCare(student)) {
    return (
      <div className={s.screen}>
        <main id="content" className={s.body}>
          <h1 className={s.title}>這個帳號不能開場次</h1>
          <p className={s.text}>開場次的帳號要先登記。請找帶場次的人開。</p>
          <Link className={s.help} href="/session/guide">
            場次說明
          </Link>
        </main>
      </div>
    );
  }
  return <HostForm />;
}
