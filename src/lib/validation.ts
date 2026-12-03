/**
 * Small validators for untrusted request bodies.
 */

import type { LatLng } from '@/lib/algorithm';
import { isPlaceType, type PlaceType } from '@/lib/google-maps';

export const MAX_NAME_LENGTH = 60;
export const MAX_ADDRESS_LENGTH = 300;

export function isLatLng(value: unknown): value is LatLng {
  if (typeof value !== 'object' || value === null) return false;
  const { lat, lng } = value as Record<string, unknown>;
  return (
    typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180
  );
}

/** Trimmed, length-limited string, or null if missing/empty. */
export function cleanString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : null;
}

/** Keep only supported place types, de-duplicated. */
export function parsePlaceTypes(value: unknown): PlaceType[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isPlaceType))];
}
