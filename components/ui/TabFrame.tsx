import { TabBar } from "@/components/ui/TabBar";
import { readAvatar } from "@/lib/avatar";
import { skipAvatar } from "@/lib/onboarding";
import { getCurrentStudent } from "@/lib/session";
import s from "@/app/(app)/(tabs)/tabs.module.css";

/**
 * The tab screens' frame: the screen beside the sidebar (the floating tab bar
 * on a phone). The sidebar shows the student's head and nickname (2026-12-06);
 * getCurrentStudent is cached per request, so the page's own call costs nothing more.
 * On /life the home draws its own left card and the sidebar steps aside (tabs.module.css).
 */
export async function TabFrame({ children }: { children: React.ReactNode }) {
  const student = await getCurrentStudent().catch(() => null);
  const avatar = student ? (readAvatar(student.avatar) ?? skipAvatar(student.name)) : null;
  return (
    <div className={s.frame}>
      <div className={s.screen}>{children}</div>
      <TabBar profile={avatar} />
    </div>
  );
}
