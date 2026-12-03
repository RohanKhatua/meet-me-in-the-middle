/**
 * Quick Mode API
 *
 * Calculates the central meeting point for a list of locations
 * and returns suggested places without creating a database session.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsKey, MAX_MATRIX_ORIGINS } from '@/lib/google-maps';
import { findMeetingPlaces } from '@/lib/meetingSearch';
import { rateLimit } from '@/lib/rateLimit';
import { cleanString, isLatLng, parsePlaceTypes, MAX_ADDRESS_LENGTH } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'search');
  if (limited) return limited;

  try {
    const body = (await request.json()) as Record<string, unknown> | null;
    const rawLocations: unknown[] = Array.isArray(body?.locations) ? body.locations : [];
    const placeTypes = parsePlaceTypes(body?.placeTypes);

    if (rawLocations.length < 2 || !rawLocations.every(isLatLng)) {
      return NextResponse.json(
        { error: 'At least 2 valid locations are required' },
        { status: 400 }
      );
    }

    if (rawLocations.length > MAX_MATRIX_ORIGINS) {
      return NextResponse.json(
        { error: `At most ${MAX_MATRIX_ORIGINS} locations are supported` },
        { status: 400 }
      );
    }

    if (placeTypes.length === 0) {
      return NextResponse.json(
        { error: 'At least one place type is required' },
        { status: 400 }
      );
    }

    const origins = rawLocations.map((loc, index) => {
      const entry = loc as { lat: number; lng: number; name?: unknown; address?: unknown };
      return {
        id: `loc_${index}`,
        name:
          cleanString(entry.name, MAX_ADDRESS_LENGTH) ??
          cleanString(entry.address, MAX_ADDRESS_LENGTH) ??
          `Location ${index + 1}`,
        location: { lat: entry.lat, lng: entry.lng },
      };
    });

    const result = await findMeetingPlaces(origins, placeTypes, getServerMapsKey());

    return NextResponse.json({
      center: result.center,
      searchRadius: result.searchRadius,
      fairnessScore: result.fairnessScore,
      places: result.places,
      locationCount: origins.length,
    });
  } catch (error) {
    console.error('Quick search error:', error);
    return NextResponse.json(
      { error: 'Failed to search for places' },
      { status: 500 }
    );
  }
}
