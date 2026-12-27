/**
 * Geocode API
 *
 * POST - Get the address at a pair of coordinates
 *
 * Runs on the server because Google's Geocoding web service refuses keys
 * restricted by HTTP referrer, which the browser key is.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsKey, reverseGeocode } from '@/lib/google-maps';
import { rateLimit } from '@/lib/rateLimit';
import { isLatLng } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'geocode');
  if (limited) return limited;

  try {
    const location: unknown = await request.json();

    if (!isLatLng(location)) {
      return NextResponse.json({ error: 'Valid coordinates are required' }, { status: 400 });
    }

    const result = await reverseGeocode(location, getServerMapsKey());

    return NextResponse.json({ address: result?.formattedAddress ?? null });
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return NextResponse.json({ error: 'Failed to find the address' }, { status: 500 });
  }
}
