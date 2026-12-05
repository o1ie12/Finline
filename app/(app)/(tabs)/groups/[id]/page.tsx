import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupDetail } from "@/components/groups/GroupDetail";
import { PageFrame, PageHeader } from "@/components/page/Page";
import { GroupsUnavailableError, groupView, requireGroupMember } from "@/lib/groups/server";
import { getCurrentStudent } from "@/lib/session";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "組隊" };

/** One group. Anyone not in it, signed in or not, gets the 404 page. */
export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getCurrentStudent().catch(() => null);
  const m = await requireGroupMember(student, id).catch((e: unknown) => {
    if (e instanceof GroupsUnavailableError) return null;
    throw e;
  });
  if (!m) notFound();
  const view = groupView(m);
  return (
    <PageFrame>
      <PageHeader kicker="組隊" title={view.name} intro={`你在這裡是「${m.member.nickname}」。`} />
      <GroupDetail initial={view} siteUrl={SITE_URL} />
    </PageFrame>
  );
}
