import PublicHeader from "@/components/site/PublicHeader";
import { TabBar } from "@/components/ui/TabBar";
import { readAvatar } from "@/lib/avatar";
import { TABS_V2 } from "@/lib/flags";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";
import s from "@/app/(app)/(tabs)/tabs.module.css";

/**
 * The tab screens' frame: the screen beside the sidebar (the floating tab bar
 * on a phone). The sidebar shows the student's head and nickname (2026-12-06);
 * getCurrentStudent is cached per request, so the page's own call costs nothing more.
 * On /life the home draws its own left card and the sidebar steps aside (tabs.module.css).
 *
 * Rebuild Phase 2 (NEXT_PUBLIC_TABS_V2): a visitor gets the same frame. On a
 * phone the public header sits above the screen, so 登入 is always there; on
 * a desktop the sidebar holds 登入 and 免費註冊. `header={false}` when the
 * page draws that header itself (the signed-out course page).
 */
export async function TabFrame({ children, header = true, next }: { children: React.ReactNode; header?: boolean; /** Where sign-up returns to. */ next?: string }) {
  const student = await getCurrentStudent().catch(() => null);
  const avatar = student ? (readAvatar(student.avatar) ?? skipAvatar(student.name)) : null;
  const guest = TABS_V2 && !student;
  return (
    <div className={s.frame}>
      <div className={s.screen}>
        {guest && header ? (
          <div className={s.guestBar}>
            <PublicHeader next={next} />
          </div>
        ) : null}
        {children}
      </div>
      <TabBar profile={avatar} guest={guest} next={next} />
    </div>
  );
}
