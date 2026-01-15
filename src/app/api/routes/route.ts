/**
 * Routes API
 * 
 * POST - Get directions between origin and destination
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDirections, type TravelMode } from '@/lib/google-maps';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { origin, destination, mode = 'driving' } = body;

    if (!origin?.lat || !origin?.lng || !destination?.lat || !destination?.lng) {
      return NextResponse.json(
        { error: 'Origin and destination coordinates are required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;
    
    const directions = await getDirections(
      { lat: origin.lat, lng: origin.lng },
      { lat: destination.lat, lng: destination.lng },
      mode as TravelMode,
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
