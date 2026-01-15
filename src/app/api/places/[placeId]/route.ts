/**
 * Place Details API
 * 
 * GET - Get detailed information about a specific place
 */

import { NextRequest, NextResponse } from 'next/server';
import { getPlaceDetails } from '@/lib/google-maps';

interface RouteParams {
  params: Promise<{ placeId: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { placeId } = await params;

    if (!placeId) {
      return NextResponse.json(
        { error: 'Place ID is required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;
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
