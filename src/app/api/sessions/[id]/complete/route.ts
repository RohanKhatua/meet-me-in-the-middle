/**
 * Session Complete API Route
 *
 * POST - Complete the session with a selected place
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { sessions } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { broadcastToSession } from '@/lib/pusher/server';
import { getPlaceDetails, getServerMapsKey } from '@/lib/google-maps';
import { rateLimit } from '@/lib/rateLimit';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const limited = await rateLimit(request, 'details');
  if (limited) return limited;

  try {
    const db = getDb();
    const { id: sessionId } = await params;
    const body = (await request.json()) as Record<string, unknown> | null;
    const placeId = typeof body?.placeId === 'string' ? body.placeId : null;

    if (!placeId) {
      return NextResponse.json(
        { error: 'Place ID is required' },
        { status: 400 }
      );
    }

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

    const placeDetails = await getPlaceDetails(placeId, getServerMapsKey());

    // Only the first finalize wins if two participants click at once.
    const updated = await db
      .update(sessions)
      .set({
        status: 'completed',
        selectedPlace: JSON.stringify(placeDetails),
      })
      .where(and(eq(sessions.id, sessionId), eq(sessions.status, 'active')))
      .returning({ id: sessions.id });

    if (updated.length === 0) {
      return NextResponse.json(
        { error: 'Session is no longer active' },
        { status: 409 }
      );
    }

    await broadcastToSession(sessionId, 'session-completed', { selectedPlace: placeDetails });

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
