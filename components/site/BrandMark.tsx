/**
 * 錢途's mark (2026-12-13 look): a route that climbs through three stations
 * on a forest tile. The route is the 途, the climb is the 錢. Colours come
 * from the tokens; decoration only, the word 錢途 beside it is the name.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" focusable="false" style={{ flex: "none" }}>
      <rect width="28" height="28" rx="7" fill="var(--ink)" />
      <path d="M6.5 19.5h5.2l4.6-8h5.2" fill="none" stroke="var(--accent, var(--signal))" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6.5" cy="19.5" r="2.3" fill="var(--ink)" stroke="var(--ink-inv)" strokeWidth="1.6" />
      <circle cx="21.5" cy="11.5" r="2.3" fill="var(--ink-inv)" />
    </svg>
  );
}
