"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CODE_SHAPE_HELP, NOT_LOGIN_CODE, readJoinCode } from "@/lib/groups/rules";
import s from "./groups.module.css";

/**
 * Join with a typed 組隊碼. The warning is always on screen; a login code
 * typed here is stopped in the browser and again on the server, and is
 * never sent to be looked up.
 */
export function JoinByCode() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function join() {
    const read = readJoinCode(value);
    if (!read.ok) {
      setProblem(read.reason === "login_code" ? NOT_LOGIN_CODE : CODE_SHAPE_HELP);
      if (read.reason === "login_code") setValue("");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch("/api/groups/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: read.code, via: "code" }) });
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
    <div className={s.form}>
      <label className={s.field}>
        組隊碼
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="KPX-482" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={9} inputMode="text" />
      </label>
      <p className={s.warn}>{NOT_LOGIN_CODE}</p>
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
      <Button variant="secondary" onClick={() => void join()} busy={busy}>
        加入
      </Button>
    </div>
  );
}
