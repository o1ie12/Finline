"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { GROUP_NAMES, KIND_LABEL, type GroupKind } from "@/lib/groups/rules";
import s from "./groups.module.css";

/** 開一個組隊: the kind, then one of the preset names. Nobody types a name. */
export function CreateGroup() {
  const router = useRouter();
  const [kind, setKind] = useState<GroupKind>("friends");
  const [name, setName] = useState<string>(GROUP_NAMES.friends[0]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch("/api/groups", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, name }) });
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (res.ok && data.id) {
        router.push(`/groups/${data.id}`);
        return;
      }
      setProblem(data.message ?? "沒有開成。檢查網路後再試一次。");
    } catch {
      setProblem("沒有開成。檢查網路後再試一次。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.form}>
      <div className={s.kinds} role="radiogroup" aria-label="組隊的種類">
        {(["friends", "class"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={s.small}
            style={kind === k ? { boxShadow: "inset 0 0 0 2px var(--ink)" } : undefined}
            onClick={() => {
              setKind(k);
              setName(GROUP_NAMES[k][0]);
            }}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <label className={s.field}>
        組隊的名字
        <select value={name} onChange={(e) => setName(e.target.value)}>
          {GROUP_NAMES[kind].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <p className={s.meta}>{kind === "class" ? "班級組隊：一個人最多加一個。" : "朋友組隊：一個人最多加兩個。"}名字只能從這裡選，別人只會看到你的暱稱。</p>
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <Button onClick={() => void create()} busy={busy} icon="plus">
        開一個組隊
      </Button>
    </div>
  );
}
