/**
 * Session Participants API Route
 * 
 * GET - Get all participants for a session
 * POST - Join a session (add participant)
 * DELETE - Leave a session (remove participant)
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { sessions, participants } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { 
  broadcastParticipantJoined, 
  broadcastParticipantLeft,
  broadcastPlacesUpdated 
} from '@/lib/pusher/server';
import { findOptimalMeetingPoint } from '@/lib/algorithm';
import { searchNearbyPlaces, type PlaceType } from '@/lib/google-maps';

interface RouteParams {
  params: Promise<{ id: string }>;
}

async function recalculateAndBroadcastPlaces(sessionId: string) {
  // Get all participants
  const allParticipants = await db.query.participants.findMany({
    where: eq(participants.sessionId, sessionId),
  });

  // Need at least 2 participants to calculate center
  if (allParticipants.length < 2) {
    return;
  }

  // Get session to check place types
  const session = await db.query.sessions.findFirst({
    where: eq(sessions.id, sessionId),
  });

  if (!session) return;

  const placeTypes: PlaceType[] = session.placeTypes 
    ? JSON.parse(session.placeTypes) 
    : ['restaurant'];

  // Calculate optimal meeting point
  const locations = allParticipants.map(p => ({
    lat: p.latitude,
    lng: p.longitude,
  }));

  const result = findOptimalMeetingPoint(locations);

  // Search for places near the center
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;
  
  try {
    const places = await searchNearbyPlaces(
      result.center,
      result.searchRadius,
      placeTypes,
      apiKey
    );

    // Broadcast the updated places to all session members
    await broadcastPlacesUpdated(
      sessionId,
      places.slice(0, 10), // Limit to top 10
      result.center,
      result.searchRadius
    );
  } catch (error) {
    console.error('Error searching places:', error);
  }
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: sessionId } = await params;

    // Verify session exists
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

    return NextResponse.json({
      participants: sessionParticipants.map(p => ({
        id: p.id,
        name: p.name,
        latitude: p.latitude,
        longitude: p.longitude,
        address: p.address,
        joinedAt: p.joinedAt,
      })),
    });
  } catch (error) {
    console.error('Error fetching participants:', error);
    return NextResponse.json(
      { error: 'Failed to fetch participants' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: sessionId } = await params;
    const body = await request.json();
    const { name, latitude, longitude, address } = body;

    if (!name || latitude === undefined || longitude === undefined) {
      return NextResponse.json(
        { error: 'Name and location are required' },
        { status: 400 }
      );
    }

    // Verify session exists and is active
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

    // Create participant
    const participantId = nanoid(10);
    const newParticipant = {
      id: participantId,
      name,
      sessionId,
      latitude,
      longitude,
      address: address || null,
      joinedAt: new Date(),
    };

    await db.insert(participants).values(newParticipant);

    // Broadcast to other participants
    await broadcastParticipantJoined(sessionId, {
      id: participantId,
      name,
      latitude,
      longitude,
      address,
    });

    // Recalculate places with new participant
    await recalculateAndBroadcastPlaces(sessionId);

    return NextResponse.json({
      id: participantId,
      name,
      latitude,
      longitude,
      address,
      joinedAt: newParticipant.joinedAt,
    });
  } catch (error) {
    console.error('Error adding participant:', error);
    return NextResponse.json(
      { error: 'Failed to join session' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: sessionId } = await params;
    const { searchParams } = new URL(request.url);
    const participantId = searchParams.get('participantId');

    if (!participantId) {
      return NextResponse.json(
        { error: 'Participant ID is required' },
        { status: 400 }
      );
    }

    // Delete the participant
    await db.delete(participants).where(
      and(
        eq(participants.id, participantId),
        eq(participants.sessionId, sessionId)
      )
    );

    // Broadcast to other participants
    await broadcastParticipantLeft(sessionId, participantId);

    // Recalculate places without this participant
    await recalculateAndBroadcastPlaces(sessionId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing participant:', error);
    return NextResponse.json(
      { error: 'Failed to leave session' },
      { status: 500 }
    );
  }
}
