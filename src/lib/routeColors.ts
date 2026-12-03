/**
 * One colour per person, used consistently for their map marker, their row in
 * the participant list, and their travel-time bar on each suggested place.
 * Ordered so the first few people get the most distinct colours.
 */
export const ROUTE_COLORS = [
  '#1f5fd1', // blue
  '#d23b2e', // red
  '#0f8a5f', // green
  '#d99a00', // amber
  '#7a4fd0', // violet
  '#00838f', // teal
  '#c2417a', // magenta
  '#5f6f22', // olive
] as const;

export function routeColor(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length];
}
