import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeShelf, type ShelfBadge } from "@/components/groups/BadgeShelf";
import { CreateGroup } from "@/components/groups/CreateGroup";
import { JoinByCode } from "@/components/groups/JoinByCode";
import s from "@/components/groups/groups.module.css";
import { PageFrame, PageHeader } from "@/components/page/Page";
import { readAvatar } from "@/lib/avatar";
import { getStudentBadges } from "@/lib/db";
import { LIFE_MAIN } from "@/lib/flags";
import { badgeMoment } from "@/lib/groups/badgeMoment";
import { KIND_LABEL, type GroupListItem } from "@/lib/groups/rules";
import { GroupsUnavailableError, myGroups } from "@/lib/groups/server";
import { badgeById } from "@/lib/ledger/rules";
import { loadLife } from "@/lib/lifeGame/lifeServer";
import { getCurrentStudent } from "@/lib/session";
import type { Student } from "@/lib/types";

export const metadata: Metadata = { title: "組隊與徽章" };

/** The student's 徽章, each with its moment from their own life when the life still has it. */
async function shelf(student: Student): Promise<ShelfBadge[]> {
  const rows = await getStudentBadges(student.id).catch(() => []);
  if (rows.length === 0) return [];
  const life = LIFE_MAIN ? await loadLife(student).catch(() => null) : null;
  const story = life && !("error" in life) ? life.story : null;
  return rows.flatMap((r) => {
    const b = badgeById(r.badge_id);
    return b ? [{ id: b.id, label: b.label, rarity: b.rarity, moment: badgeMoment(b.id, story) }] : [];
  });
}

/**
 * 組隊與徽章 (Phase 3): the student's groups, opening one, joining one by
 * 組隊碼, and the 徽章 shelf. No board: a group shows nicknames only.
 */
export default async function GroupsPage() {
  const student = await getCurrentStudent().catch(() => null);
  if (!student) redirect("/signup?next=/groups");
  let groups: GroupListItem[] | null = null;
  try {
    groups = await myGroups(student);
  } catch (e) {
    if (!(e instanceof GroupsUnavailableError)) throw e;
  }
  const badges = await shelf(student);
  return (
    <PageFrame>
      <PageHeader title="組隊與徽章" intro="和同學或朋友組一隊，一起把路線走完。組隊裡只看得到系統配的暱稱。" />
      {groups === null ? (
        <section className={s.section}>
          <p className={s.empty}>組隊還沒開放。</p>
        </section>
      ) : (
        <>
          <section className={s.section} aria-labelledby="my-groups">
            <h2 id="my-groups" className={s.sectionTitle}>
              我的組隊
            </h2>
            {groups.length === 0 ? (
              <p className={s.empty}>還沒有加入組隊。</p>
            ) : (
              <ul className={s.list}>
                {groups.map((g) => (
                  <li key={g.id}>
                    <Link href={`/groups/${g.id}`} className={`${s.row} ${s.rowLink}`}>
                      <div>
                        <p className={s.name}>{g.name}</p>
                        <p className={s.meta}>
                          {KIND_LABEL[g.kind]} · {g.memberCount} 人 · 你是「{g.yourNickname}」{g.youAreOwner ? " · 開團" : ""}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={s.section} aria-labelledby="join">
            <h2 id="join" className={s.sectionTitle}>
              用組隊碼加入
            </h2>
            <JoinByCode />
          </section>
          <section className={s.section} aria-labelledby="create">
            <h2 id="create" className={s.sectionTitle}>
              開一個組隊
            </h2>
            <CreateGroup />
          </section>
        </>
      )}
      <section className={s.section} aria-labelledby="badges">
        <h2 id="badges" className={s.sectionTitle}>
          徽章
        </h2>
        <BadgeShelf badges={badges} avatar={readAvatar(student.avatar)} />
      </section>
    </PageFrame>
  );
}
