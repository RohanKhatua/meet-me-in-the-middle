/**
 * Session Participants API Route
 *
 * GET - Get all participants for a session
 * POST - Join a session (add participant)
 * DELETE - Leave a session (remove participant)
 *
 * Join/leave events are broadcast over Pusher; each client then re-fetches
 * suggested places itself (see /api/sessions/[id]/places).
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { sessions, participants } from '@/db/schema';
import { eq, and, count } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { broadcastToSession } from '@/lib/pusher/server';
import { MAX_MATRIX_ORIGINS } from '@/lib/google-maps';
import { cleanString, isLatLng, MAX_ADDRESS_LENGTH, MAX_NAME_LENGTH } from '@/lib/validation';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/** Bounded by how many origins one Distance Matrix request can take. */
const MAX_PARTICIPANTS = MAX_MATRIX_ORIGINS;

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const db = getDb();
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
    const db = getDb();
    const { id: sessionId } = await params;
    const body = (await request.json()) as Record<string, unknown> | null;

    const name = cleanString(body?.name, MAX_NAME_LENGTH);
    const address = cleanString(body?.address, MAX_ADDRESS_LENGTH);
    const location = { lat: body?.latitude, lng: body?.longitude };

    if (!name || !isLatLng(location)) {
      return NextResponse.json(
        { error: 'Name and a valid location are required' },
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

    if (session.status !== 'active' || session.expiresAt < new Date()) {
      return NextResponse.json(
        { error: 'Session is no longer active' },
        { status: 400 }
      );
    }

    const [{ value: participantCount }] = await db
      .select({ value: count() })
      .from(participants)
      .where(eq(participants.sessionId, sessionId));

    if (participantCount >= MAX_PARTICIPANTS) {
      return NextResponse.json(
        { error: `Sessions are limited to ${MAX_PARTICIPANTS} participants` },
        { status: 400 }
      );
    }

    const newParticipant = {
      id: nanoid(10),
      name,
      sessionId,
      latitude: location.lat,
      longitude: location.lng,
      address,
      joinedAt: new Date(),
    };

    await db.insert(participants).values(newParticipant);

    const payload = {
      id: newParticipant.id,
      name,
      latitude: location.lat,
      longitude: location.lng,
      address,
    };

    await broadcastToSession(sessionId, 'participant-joined', { participant: payload });

    return NextResponse.json({ ...payload, joinedAt: newParticipant.joinedAt });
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
    const db = getDb();
    const { id: sessionId } = await params;
    const { searchParams } = new URL(request.url);
    const participantId = searchParams.get('participantId');

    if (!participantId) {
      return NextResponse.json(
        { error: 'Participant ID is required' },
        { status: 400 }
      );
    }

    const deleted = await db
      .delete(participants)
      .where(
        and(
          eq(participants.id, participantId),
          eq(participants.sessionId, sessionId)
        )
      )
      .returning({ id: participants.id });

    if (deleted.length > 0) {
      await broadcastToSession(sessionId, 'participant-left', { participantId });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing participant:', error);
    return NextResponse.json(
      { error: 'Failed to leave session' },
      { status: 500 }
    );
  }
}
