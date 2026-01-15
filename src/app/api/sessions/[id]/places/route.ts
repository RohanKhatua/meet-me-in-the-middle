/**
 * Places Search API Route
 * 
 * GET - Search for places near the session's computed center
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { sessions, participants } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { findOptimalMeetingPoint } from '@/lib/algorithm';
import { searchNearbyPlaces, getTravelTimes, type PlaceType } from '@/lib/google-maps';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: sessionId } = await params;
    const { searchParams } = new URL(request.url);
    const typesParam = searchParams.get('types');
    const radiusParam = searchParams.get('radius');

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

    // Get participants
    const sessionParticipants = await db.query.participants.findMany({
      where: eq(participants.sessionId, sessionId),
    });

    if (sessionParticipants.length < 1) {
      return NextResponse.json(
        { error: 'At least one participant is required' },
        { status: 400 }
      );
    }

    // Determine place types
    const placeTypes: PlaceType[] = typesParam 
      ? typesParam.split(',') as PlaceType[]
      : session.placeTypes 
        ? JSON.parse(session.placeTypes) 
        : ['restaurant'];

    // Calculate optimal meeting point
    const locations = sessionParticipants.map(p => ({
      lat: p.latitude,
      lng: p.longitude,
    }));

    const meetingPoint = findOptimalMeetingPoint(locations);
    
    // Allow custom radius override
    const searchRadius = radiusParam 
      ? parseInt(radiusParam, 10) 
      : meetingPoint.searchRadius;

    // Search for places
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;
    const places = await searchNearbyPlaces(
      meetingPoint.center,
      searchRadius,
      placeTypes,
      apiKey
    );

    // Get travel times for each place from each participant
    const placesWithTravelTimes = await Promise.all(
      places.slice(0, 10).map(async (place) => {
        const origins = sessionParticipants.map(p => ({
          id: p.id,
          location: { lat: p.latitude, lng: p.longitude },
        }));

        try {
          const travelTimes = await getTravelTimes(
            origins,
            place.location,
            'driving',
            apiKey
          );

          return {
            ...place,
            travelTimes: travelTimes.map(tt => ({
              participantId: tt.participantId,
              participantName: sessionParticipants.find(p => p.id === tt.participantId)?.name,
              distance: tt.distance,
              duration: tt.duration,
              distanceText: tt.distanceText,
              durationText: tt.durationText,
            })),
          };
        } catch (error) {
          console.error('Error getting travel times for place:', place.name, error);
          return {
            ...place,
            travelTimes: [],
          };
        }
      })
    );

    return NextResponse.json({
      center: meetingPoint.center,
      searchRadius,
      fairnessScore: meetingPoint.fairnessScore,
      places: placesWithTravelTimes,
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
