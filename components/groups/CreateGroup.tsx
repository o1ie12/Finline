"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { GROUP_NAME_MAX, GROUP_NAMES, KIND_LABEL, type GroupKind } from "@/lib/groups/rules";
import s from "./groups.module.css";

/** 開一個組隊: the kind, then a name the owner types (the server checks it). */
export function CreateGroup() {
  const router = useRouter();
  const [kind, setKind] = useState<GroupKind>("friends");
  const [name, setName] = useState("");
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
            onClick={() => setKind(k)}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <label className={s.field}>
        組隊的名字
        <input
          className={s.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`例如：${GROUP_NAMES[kind][0]}`}
          maxLength={GROUP_NAME_MAX * 2}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      <div className={s.suggest} aria-label="或選一個">
        {GROUP_NAMES[kind].map((n) => (
          <button key={n} type="button" className={s.small} onClick={() => setName(n)}>
            {n}
          </button>
        ))}
      </div>
      <p className={s.meta}>{kind === "class" ? "班級組隊：一個人最多加一個。" : "朋友組隊：一個人最多加兩個。"}有組隊碼的人都看得到這個名字，別放學校或真名。</p>
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <Button onClick={() => void create()} busy={busy} disabled={!name.trim()} icon="plus">
        開一個組隊
      </Button>
    </div>
  );
}
