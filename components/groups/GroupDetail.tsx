"use client";

import { useRouter } from "next/navigation";
import { EXPORT_COPY } from "@/lib/groups/export";
import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { BOARD_COPY, KIND_LABEL, NOT_LOGIN_CODE, REPORT_COPY, joinPath, lineShareUrl, type GroupView } from "@/lib/groups/rules";
import s from "./groups.module.css";

type Confirm = { kind: "leave" } | { kind: "archive" } | { kind: "rotate" } | { kind: "report" };

/** Said on the row before the owner confirms a removal. */
export const REMOVE_WARNING = "移除後，這個人不能再用組隊碼加回來。";

const ERRORS: Record<string, string> = {
  owner_only: "只有開團的人可以這樣做。",
  owner_must_archive: "開團的人不能離開，可以關閉這個組隊。",
  self: "不能把自己移除。",
  not_found: "這位成員已經不在了。",
  busy: "現在有點忙，等一下再試。",
  unavailable: REPORT_COPY.unavailable,
};

/**
 * One group, for its members: the 組隊碼 and the link to share it, the
 * members by nickname, and the actions. The owner can change the code,
 * remove a member (confirmed inline on the member's row) and close the
 * group (confirmed in an alert); each of those asks first.
 */
export function GroupDetail({ initial, siteUrl }: { initial: GroupView; siteUrl: string }) {
  const router = useRouter();
  const [group, setGroup] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const link = (via: "copy" | "line" | "ig") => `${siteUrl}${joinPath(group.code, via)}`;

  async function act(action: string, nickname?: string) {
    setBusy(action);
    setProblem(null);
    try {
      const res = await fetch(`/api/groups/${group.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, nickname }) });
      const data = (await res.json().catch(() => ({}))) as { group?: GroupView; ok?: boolean; error?: string };
      if (res.status === 404) {
        // The group is gone for this student (closed, or they were removed).
        router.push("/groups");
        return;
      }
      if (!res.ok) {
        setProblem(ERRORS[data.error ?? ""] ?? "沒有成功。檢查網路後再試一次。");
        return;
      }
      if (data.group) {
        setGroup(data.group);
        // The page's title is the group's name: hide it there too.
        if (action === "report") router.refresh();
      } else {
        router.push("/groups");
        router.refresh();
      }
    } catch {
      setProblem("沒有成功。檢查網路後再試一次。");
    } finally {
      setBusy(null);
    }
  }

  async function copy(via: "copy" | "ig") {
    try {
      await navigator.clipboard.writeText(link(via));
      setCopied(via);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setProblem("沒辦法複製。可以直接把組隊碼告訴朋友。");
    }
  }

  const alert = confirm
    ? {
        leave: { title: "要離開這個組隊嗎？", body: "離開之後，可以用組隊碼再加入。", action: "離開", run: () => act("leave") },
        archive: { title: "要關閉這個組隊嗎？", body: "關閉之後，所有人都會離開，組隊碼也不能再用。", action: "關閉組隊", run: () => act("archive") },
        rotate: { title: "要換一個新的組隊碼嗎？", body: "舊的碼和舊的連結會失效，已經在裡面的人不受影響。", action: "換新的組隊碼", run: () => act("rotate") },
        report: { title: REPORT_COPY.ask, body: REPORT_COPY.body, action: REPORT_COPY.confirm, run: () => act("report") },
      }[confirm.kind]
    : null;

  return (
    <>
      <section className={s.section} aria-labelledby="g-code">
        <h2 id="g-code" className={s.sectionTitle}>
          邀請
        </h2>
        <div className={s.form}>
          <p className={s.meta}>組隊碼</p>
          <p className={s.code}>{group.code}</p>
          <p className={s.warn}>{NOT_LOGIN_CODE}</p>
          <div className={s.share}>
            <a className={s.small} href={lineShareUrl(link("line"), group.name)} target="_blank" rel="noopener noreferrer">
              用 LINE 分享
            </a>
            <button type="button" className={s.small} onClick={() => void copy("copy")}>
              {copied === "copy" ? "已複製連結" : "複製連結"}
            </button>
            <button type="button" className={s.small} onClick={() => void copy("ig")}>
              {copied === "ig" ? "已複製，貼到 IG" : "複製給 IG"}
            </button>
            {group.youAreOwner ? (
              <button type="button" className={s.small} onClick={() => setConfirm({ kind: "rotate" })} aria-busy={busy === "rotate" || undefined}>
                換新的組隊碼
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Phase H: the weekly board, when the owner turned it on. */}
      {group.board || group.youAreOwner ? (
        <section className={s.section} aria-labelledby="g-board">
          <h2 id="g-board" className={s.sectionTitle}>
            {BOARD_COPY.title}
            {group.board ? <span className={s.boardWeek}>{group.board.weekLabel}</span> : null}
          </h2>
          {group.board ? (
            <div className={s.board}>
              <p className={s.boardGoal}>{group.board.goal}</p>
              {group.board.ranking?.length ? (
                <ol className={s.rank}>
                  {group.board.ranking.map((r) => (
                    <li key={r.nickname}>
                      <span className={s.place}>{r.place}</span>
                      <span className={s.name}>{r.nickname}</span>
                      <span className={s.meta}>
                        {r.clears} 站{r.badges.length ? `，${r.badges.join("、")}` : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : null}
              {group.board.others ? <p className={s.meta}>另外 {group.board.others} 人本週有進度</p> : null}
              {group.board.counted < group.memberCount ? <p className={s.meta}>{BOARD_COPY.newWeek}</p> : null}
              <p className={s.meta}>{BOARD_COPY.rule}</p>
            </div>
          ) : (
            <p className={s.meta}>{BOARD_COPY.ownerOff}</p>
          )}
          {group.youAreOwner ? (
            <div className={s.share}>
              <button type="button" className={s.small} onClick={() => void act(group.boardOn ? "boardOff" : "boardOn")} aria-busy={busy === "boardOn" || busy === "boardOff" || undefined}>
                {group.boardOn ? BOARD_COPY.off : BOARD_COPY.on}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className={s.section} aria-labelledby="g-members">
        <h2 id="g-members" className={s.sectionTitle}>
          成員 {group.memberCount} / {group.maxMembers}
        </h2>
        <ul className={s.list}>
          {group.members.map((m) => (
            <li key={m.nickname} className={s.row}>
              <div>
                <p className={s.name}>
                  {m.nickname}
                  {m.you ? <span className={s.you}>（你）</span> : null}
                </p>
                {m.owner ? <p className={s.meta}>開團</p> : null}
              </div>
              {m.you ? (
                <button type="button" className={s.small} onClick={() => void act("reroll")} aria-busy={busy === "reroll" || undefined}>
                  換一個暱稱
                </button>
              ) : group.youAreOwner && removing !== m.nickname ? (
                <button type="button" className={`${s.small} ${s.danger}`} onClick={() => setRemoving(m.nickname)}>
                  移除
                </button>
              ) : null}
              {removing === m.nickname ? (
                <div className={s.confirm} role="group" aria-label={`確認移除「${m.nickname}」`}>
                  <p className={s.meta}>{REMOVE_WARNING}</p>
                  <div className={s.share}>
                    <button
                      type="button"
                      className={`${s.small} ${s.danger}`}
                      aria-busy={busy === "remove" || undefined}
                      onClick={() => {
                        setRemoving(null);
                        void act("remove", m.nickname);
                      }}
                    >
                      確定移除「{m.nickname}」
                    </button>
                    <button type="button" className={s.small} onClick={() => setRemoving(null)}>
                      取消
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        <p className={s.meta}>這裡只看得到暱稱。暱稱是系統配的，按「換一個暱稱」可以免費再抽。</p>
        {/* Phase G3: the class group's owner (the teacher) downloads 前測/後測 by nickname. */}
        {group.youAreOwner && group.kind === "class" ? (
          <div className={s.share}>
            <a className={s.small} href={`/api/groups/${group.id}/export`} download>
              {EXPORT_COPY.button}
            </a>
            <p className={s.meta}>{EXPORT_COPY.owner}</p>
          </div>
        ) : group.kind === "class" ? (
          <p className={s.meta}>{EXPORT_COPY.join}</p>
        ) : null}
        <label className={s.meta} style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={group.youOptedOut} disabled={busy !== null} onChange={(e) => void act(e.target.checked ? "optOut" : "optIn")} />
          不要把我的暱稱放上本週看板的排名（還是會算進「另外 N 人本週有進度」）
        </label>
      </section>

      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}

      <section className={s.section}>
        {group.youAreOwner ? (
          <Button variant="destructive" onClick={() => setConfirm({ kind: "archive" })} busy={busy === "archive"}>
            關閉這個組隊
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setConfirm({ kind: "leave" })} busy={busy === "leave"}>
            離開這個組隊
          </Button>
        )}
        <p className={s.meta}>{KIND_LABEL[group.kind]}組隊</p>
        {/* Phase F3: a member of a friend group can report its name; the owner never learns who. */}
        {group.youReported ? (
          <p className={s.meta} role="status">
            {REPORT_COPY.done}
          </p>
        ) : group.canReport ? (
          <button type="button" className={`${s.small} ${s.danger}`} onClick={() => setConfirm({ kind: "report" })} aria-busy={busy === "report" || undefined}>
            {REPORT_COPY.button}
          </button>
        ) : null}
      </section>

      {alert ? (
        <Alert
          title={alert.title}
          body={alert.body}
          action={alert.action}
          onAction={() => {
            setConfirm(null);
            void alert.run();
          }}
          onCancel={() => setConfirm(null)}
        />
      ) : null}
    </>
  );
}
