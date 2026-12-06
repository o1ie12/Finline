"use client";

/**
 * The one big animation: a full-screen card for something that matters (a
 * pay slip opening, a chapter ending, a birthday). It rises and settles in
 * 300 ms; under reduced motion it simply appears. One main action.
 * A3 (2026-12-06): when it can be dismissed it has a visible 44 px close
 * button; focus stays inside while open (useDialog); the head with the
 * title stays on top, opaque, when the card scrolls.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useRef, type ReactNode } from "react";
import { XIcon } from "./icons";
import { useDialog } from "./useDialog";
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

  useDialog(card, open, onDismiss);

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
            <div className={s.momentHead}>
              <div className={s.momentHeadText}>
                {kicker ? <div className={s.momentKicker}>{kicker}</div> : null}
                <h2 id={titleId} className={s.momentTitle}>
                  {title}
                </h2>
              </div>
              {onDismiss ? (
                <button type="button" className={s.close} onClick={onDismiss} aria-label="關閉">
                  <XIcon size={20} weight="bold" aria-hidden />
                </button>
              ) : null}
            </div>
            {lead ? <p className={s.momentLead}>{lead}</p> : null}
            {children}
            <div style={{ display: "grid", gap: "var(--s-2)" }}>{actions}</div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
