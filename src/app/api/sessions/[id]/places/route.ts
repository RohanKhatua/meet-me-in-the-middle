/**
 * Places Search API Route
 *
 * GET - Search for places near the session's computed center
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { sessions, participants } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { getServerMapsKey, MAX_SEARCH_RADIUS } from '@/lib/google-maps';
import { findMeetingPlaces } from '@/lib/meetingSearch';
import { rateLimit } from '@/lib/rateLimit';
import { parsePlaceTypes } from '@/lib/validation';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const limited = await rateLimit(request, 'search');
  if (limited) return limited;

  try {
    const db = getDb();
    const { id: sessionId } = await params;
    const { searchParams } = new URL(request.url);
    const typesParam = searchParams.get('types');
    const radiusParam = searchParams.get('radius');

    const session = await db.query.sessions.findFirst({
      where: eq(sessions.id, sessionId),
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    const sessionParticipants = await db.query.participants.findMany({
      where: eq(participants.sessionId, sessionId),
    });

    if (sessionParticipants.length < 1) {
      return NextResponse.json(
        { error: 'At least one participant is required' },
        { status: 400 }
      );
    }

    // Query param overrides the session's saved types; default to restaurants.
    let placeTypes = typesParam
      ? parsePlaceTypes(typesParam.split(','))
      : parsePlaceTypes(session.placeTypes ? JSON.parse(session.placeTypes) : []);
    if (placeTypes.length === 0) placeTypes = ['restaurant'];

    const radius = radiusParam ? Number.parseInt(radiusParam, 10) : NaN;

    const result = await findMeetingPlaces(
      sessionParticipants.map(p => ({
        id: p.id,
        name: p.name,
        location: { lat: p.latitude, lng: p.longitude },
      })),
      placeTypes,
      getServerMapsKey(),
      Number.isFinite(radius) && radius > 0
        ? { radius: Math.min(radius, MAX_SEARCH_RADIUS) }
        : {}
    );

    return NextResponse.json({
      center: result.center,
      searchRadius: result.searchRadius,
      fairnessScore: result.fairnessScore,
      places: result.places,
      participantCount: sessionParticipants.length,
    });
  } catch (error) {
    console.error('Error searching places:', error);
    return NextResponse.json(
      { error: 'Failed to search places' },
      { status: 500 }
    );
  }
}
