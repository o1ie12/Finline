"use client";

/**
 * A notification on the character's phone: the app's icon tile, its name,
 * when, a title and one or two lines. Bank alerts, a friend's message, a bill,
 * and the scams that arrive the same way. Tapping it opens the event.
 *
 * `variant="row"` (the desktop 通知 card, 2026-12-06): no tile, a thin stripe
 * in the app's colour, and the meta line on one line: 「學校 · 現在 · 要你決定」.
 */
import { motion, useReducedMotion } from "motion/react";
import { BankIcon, ChatCircleIcon, ReceiptIcon, StudentIcon, WarningIcon, type Icon } from "./icons";
import s from "./ui.module.css";

export type PhoneApp = "bank" | "chat" | "bill" | "alert" | "school";

const APPS: Record<PhoneApp, { icon: Icon; name: string; cls: string }> = {
  bank: { icon: BankIcon, name: "銀行", cls: s["app-bank"] },
  chat: { icon: ChatCircleIcon, name: "訊息", cls: s["app-chat"] },
  bill: { icon: ReceiptIcon, name: "帳單", cls: s["app-bill"] },
  alert: { icon: WarningIcon, name: "提醒", cls: s["app-alert"] },
  school: { icon: StudentIcon, name: "學校", cls: s["app-school"] },
};

export function PhoneNotice({
  app,
  from,
  when,
  title,
  body,
  onOpen,
  index = 0,
  variant = "tile",
  ask = false,
}: {
  app: PhoneApp;
  /** Shown instead of the app's name, e.g. a friend's name. */
  from?: string;
  when: string;
  title: string;
  body?: string;
  onOpen?: () => void;
  /** Position in a stack, for a short stagger. */
  index?: number;
  variant?: "tile" | "row";
  /** It waits for a choice: the meta line says 要你決定. */
  ask?: boolean;
}) {
  const reduce = useReducedMotion();
  const a = APPS[app];
  const IconC = a.icon;
  if (variant === "row") {
    return (
      <button type="button" className={s.noticeRow} onClick={onOpen} data-app={app}>
        <span className={s.noticeMeta}>
          {from ?? a.name} · {when}
          {ask ? <> · 要你決定</> : null}
        </span>
        <span className={s.noticeRowTitle}>{title}</span>
        {body ? <span className={s.noticeRowBody}>{body}</span> : null}
      </button>
    );
  }
  return (
    <motion.button
      type="button"
      className={s.notice}
      onClick={onOpen}
      initial={reduce ? false : { y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.24, delay: reduce ? 0 : index * 0.06, ease: "easeOut" }}
    >
      <span className={`${s.appIcon} ${a.cls}`} aria-hidden>
        <IconC size={22} weight="fill" />
      </span>
      <span>
        <span className={s.noticeTop}>
          <span>{from ?? a.name}</span>
          <span>{when}</span>
        </span>
        <span className={s.noticeTitle}>{title}</span>
        {body ? <span className={s.noticeBody}>{body}</span> : null}
      </span>
    </motion.button>
  );
}
