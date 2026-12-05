"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import s from "./groups.module.css";

/** On /join/<code>, signed in: one tap joins, with where the link came from. */
export function JoinButton({ code, via }: { code: string; via: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function join() {
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch("/api/groups/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, via }) });
      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (res.ok && data.id) {
        router.push(`/groups/${data.id}`);
        return;
      }
      setProblem(data.message ?? "沒有加入。檢查網路後再試一次。");
    } catch {
      setProblem("沒有加入。檢查網路後再試一次。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <Button onClick={() => void join()} busy={busy}>
        加入這個組隊
      </Button>
    </>
  );
}
