/**
 * API key used for server-side Google Maps web service calls (Places,
 * Distance Matrix, Directions).
 *
 * Prefer a dedicated server key (GOOGLE_MAPS_API_KEY) restricted by API rather
 * than by HTTP referrer: server requests carry no referrer, and this key is
 * never sent to the browser. Falls back to the public browser key so existing
 * single-key setups keep working.
 */
export function getServerMapsKey(): string {
  const key = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) {
    throw new Error('GOOGLE_MAPS_API_KEY (or NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) is not set');
  }
  return key;
}
