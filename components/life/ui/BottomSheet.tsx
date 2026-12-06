"use client";

/**
 * A sheet that rises from the bottom (240 ms) over a scrim. Closes on the
 * close button, the scrim, Escape, or a drag down. Focus moves into the sheet,
 * stays there while it is open, and goes back to where it was on close; the
 * page behind does not scroll (useDialog).
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useRef, type ReactNode } from "react";
import { XIcon } from "./icons";
import { useDialog } from "./useDialog";
import s from "./ui.module.css";

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useDialog(panel, open, onClose);

  const dur = reduce ? 0 : 0.24;
  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="scrim"
            className={s.scrim}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur }}
          />
          <motion.div
            key="sheet"
            ref={panel}
            className={`${s.sheet} life`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: dur, ease: [0.2, 0.8, 0.2, 1] }}
            drag={reduce ? false : "y"}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) onClose();
            }}
          >
            <div className={s.grip} aria-hidden />
            <div className={s.sheetHead}>
              <h2 id={titleId} className={s.sheetTitle}>
                {title}
              </h2>
              <button type="button" className={s.close} onClick={onClose} aria-label="關閉">
                <XIcon size={20} weight="bold" aria-hidden />
              </button>
            </div>
            <div className={s.sheetBody}>{children}</div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
