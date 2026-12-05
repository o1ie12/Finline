import s from "./landing.module.css";

/**
 * A section's heading row. The station numbers (FL01 …) that sat beside
 * each heading are gone (2026-12-05): numbered section labels on sections
 * that aren't steps are a template's tell.
 */
export function SectionTag({ children }: { code?: string; children: React.ReactNode }) {
  return <div className={s.tagRow}>{children}</div>;
}

export function Arrow() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
