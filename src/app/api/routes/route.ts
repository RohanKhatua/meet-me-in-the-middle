/**
 * Routes API
 * 
 * POST - Get directions between origin and destination
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDirections, getServerMapsKey, type TravelMode } from '@/lib/google-maps';
import { rateLimit } from '@/lib/rateLimit';
import { isLatLng } from '@/lib/validation';

const TRAVEL_MODES: TravelMode[] = ['driving', 'walking', 'bicycling', 'transit'];

function isTravelMode(value: unknown): value is TravelMode {
  return TRAVEL_MODES.includes(value as TravelMode);
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'directions');
  if (limited) return limited;

  try {
    const body = (await request.json()) as Record<string, unknown> | null;
    const origin = body?.origin;
    const destination = body?.destination;
    const mode = body?.mode ?? 'driving';

    if (!isLatLng(origin) || !isLatLng(destination)) {
      return NextResponse.json(
        { error: 'Origin and destination coordinates are required' },
        { status: 400 }
      );
    }

    if (!isTravelMode(mode)) {
      return NextResponse.json(
        { error: `Mode must be one of: ${TRAVEL_MODES.join(', ')}` },
        { status: 400 }
      );
    }

    const apiKey = getServerMapsKey();
    
    const directions = await getDirections(
      { lat: origin.lat, lng: origin.lng },
      { lat: destination.lat, lng: destination.lng },
      mode,
      apiKey
    );

    return NextResponse.json(directions);
  } catch (error) {
    console.error('Error getting directions:', error);
    return NextResponse.json(
      { error: 'Failed to get directions' },
      { status: 500 }
    );
  }
}
