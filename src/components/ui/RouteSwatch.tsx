/**
 * A short route line ending in a stop: the per-person colour key used in lists.
 */
export function RouteSwatch({ color }: { color: string }) {
  return (
    <svg width="24" height="14" viewBox="0 0 24 14" aria-hidden className="shrink-0">
      <path d="M2 7H15" stroke={color} strokeWidth="4" strokeLinecap="round" />
      <circle cx="17" cy="7" r="4.5" fill="var(--surface)" stroke={color} strokeWidth="3" />
    </svg>
  );
}
