import { ROUTE_COLORS } from '@/lib/routeColors';

/**
 * Three route lines meeting at an interchange.
 */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className="shrink-0">
      <path d="M3.5 4.5 13 14" stroke={ROUTE_COLORS[0]} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M24.5 4.5 15 14" stroke={ROUTE_COLORS[1]} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M14 25V15" stroke={ROUTE_COLORS[2]} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="14" cy="14" r="5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
    </svg>
  );
}
