/**
 * Session Complete API Route
 * 
 * POST - Complete the session with a selected place
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { sessions } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { broadcastSessionCompleted } from '@/lib/pusher/server';
import { getPlaceDetails } from '@/lib/google-maps';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: sessionId } = await params;
    const body = await request.json();
    const { placeId } = body;

    if (!placeId) {
      return NextResponse.json(
        { error: 'Place ID is required' },
        { status: 400 }
      );
    }

    // Get session
    const session = await db.query.sessions.findFirst({
      where: eq(sessions.id, sessionId),
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    if (session.status !== 'active') {
      return NextResponse.json(
        { error: 'Session is no longer active' },
        { status: 400 }
      );
    }

    // Get full place details
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;
    const placeDetails = await getPlaceDetails(placeId, apiKey);

    // Update session status
    await db.update(sessions)
      .set({
        status: 'completed',
        selectedPlace: JSON.stringify(placeDetails),
      })
      .where(eq(sessions.id, sessionId));

    // Broadcast to all participants
    await broadcastSessionCompleted(sessionId, placeDetails);

    return NextResponse.json({
      success: true,
      selectedPlace: placeDetails,
    });
  } catch (error) {
    console.error('Error completing session:', error);
    return NextResponse.json(
      { error: 'Failed to complete session' },
      { status: 500 }
    );
  }
}
