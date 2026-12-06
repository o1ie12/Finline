import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { JoinButton } from "@/components/groups/JoinButton";
import s from "@/components/groups/groups.module.css";
import { PageFrame, PageHeader } from "@/components/page/Page";
import { Button } from "@/components/ui/Button";
import { EXPORT_COPY } from "@/lib/groups/export";
import { GROUP_COPY, KIND_LABEL, NOT_LOGIN_CODE, REPORTED_NAME, joinPath, readJoinCode, readVia } from "@/lib/groups/rules";
import { GroupsUnavailableError, joinPreview, reportedBy, requireGroupMember, wasRemoved } from "@/lib/groups/server";
import { currentAddress } from "@/lib/rateLimit";
import { getCurrentStudent } from "@/lib/session";

export const metadata: Metadata = { title: "加入組隊", robots: { index: false } };

/**
 * /join/<組隊碼>?via=line|ig|copy: the one group page for someone not in
 * the group. It shows the group's name, kind and member count, nothing
 * about the members. Signed out, joining goes through sign-up and comes
 * back here; a member is sent to the group itself.
 */
export default async function JoinPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ via?: string }> }) {
  const read = readJoinCode(decodeURIComponent((await params).code));
  if (!read.ok) notFound();
  const via = readVia((await searchParams).via);
  const found = await joinPreview(read.code, await currentAddress()).catch((e: unknown) => {
    if (e instanceof GroupsUnavailableError) return "not_found" as const;
    throw e;
  });
  if (found === "not_found") notFound();
  const student = await getCurrentStudent().catch(() => null);
  if (found !== "too_many" && student && (await requireGroupMember(student, found.group.id))) redirect(`/groups/${found.group.id}`);
  const removed = found !== "too_many" && (await wasRemoved(student, found.group.id));
  // Phase F3: a name this student reported stays hidden for them here too.
  const hidden = found !== "too_many" && (await reportedBy(student, found.group.id));
  const back = via === "code" ? joinPath(read.code) : joinPath(read.code, via);
  return (
    <PageFrame>
      {found === "too_many" ? (
        <PageHeader title="加入組隊" intro={GROUP_COPY.too_many} />
      ) : (
        <>
          <PageHeader kicker={`${KIND_LABEL[found.preview.kind]}組隊`} title={hidden ? REPORTED_NAME : found.preview.name} intro={`${found.preview.memberCount} 人在這個組隊裡。加入之後，大家只看得到你的暱稱。`} />
          <section className={s.section}>
            <p className={s.warn}>{NOT_LOGIN_CODE}</p>
            {found.preview.kind === "class" ? <p className={s.meta}>{EXPORT_COPY.join}</p> : null}
            {removed ? (
              <p className={s.problem}>{GROUP_COPY.removed}</p>
            ) : found.preview.full ? (
              <p className={s.problem}>{GROUP_COPY.full}</p>
            ) : student ? (
              <JoinButton code={read.code} via={via} />
            ) : (
              <Button href={`/signup?next=${encodeURIComponent(back)}`}>登入或註冊後加入</Button>
            )}
          </section>
        </>
      )}
    </PageFrame>
  );
}
