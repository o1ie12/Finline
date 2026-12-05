import s from "./landing.module.css";

/**
 * A section's heading row. The station numbers (FL01 …) that sat beside
 * each heading are gone (2026-12-05): numbered section labels on sections
 * that aren't steps are a template's tell.
 */
export function SectionTag({ children }: { code?: string; children: React.ReactNode }) {
  return <div className={s.tagRow}>{children}</div>;
}
