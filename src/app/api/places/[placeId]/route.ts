/**
 * Place Details API
 * 
 * GET - Get detailed information about a specific place
 */

import { NextRequest, NextResponse } from 'next/server';
import { getPlaceDetails, getServerMapsKey } from '@/lib/google-maps';
import { rateLimit } from '@/lib/rateLimit';

interface RouteParams {
  params: Promise<{ placeId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const limited = await rateLimit(request, 'details');
  if (limited) return limited;

  try {
    const { placeId } = await params;

    if (!placeId) {
      return NextResponse.json(
        { error: 'Place ID is required' },
        { status: 400 }
      );
    }

    const apiKey = getServerMapsKey();
    const details = await getPlaceDetails(placeId, apiKey);

    return NextResponse.json(details);
  } catch (error) {
    console.error('Error getting place details:', error);
    return NextResponse.json(
      { error: 'Failed to get place details' },
      { status: 500 }
    );
  }
}
