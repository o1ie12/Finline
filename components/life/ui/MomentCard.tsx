"use client";

/**
 * The one big animation: a full-screen card for something that matters (a
 * pay slip opening, a chapter ending, a birthday). It rises and settles in
 * 300 ms; under reduced motion it simply appears. One main action.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import s from "./ui.module.css";

export function MomentCard({
  open,
  kicker,
  title,
  lead,
  children,
  actions,
  onDismiss,
}: {
  open: boolean;
  kicker?: string;
  title: string;
  lead?: string;
  children?: ReactNode;
  /** The buttons, main action first. */
  actions: ReactNode;
  /** Escape closes it when given. */
  onDismiss?: () => void;
}) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss?.();
    };
    document.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => card.current?.focus(), 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onDismiss]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className={`${s.moment} life`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
        >
          <motion.div
            ref={card}
            className={s.momentCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduce ? false : { y: 40, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={reduce ? undefined : { y: 20, opacity: 0 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 30, mass: 0.9 }}
          >
            {kicker ? <div className={s.momentKicker}>{kicker}</div> : null}
            <h2 id={titleId} className={s.momentTitle}>
              {title}
            </h2>
            {lead ? <p className={s.momentLead}>{lead}</p> : null}
            {children}
            <div style={{ display: "grid", gap: "var(--s-2)" }}>{actions}</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
