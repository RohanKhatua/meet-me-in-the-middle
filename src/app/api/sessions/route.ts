/**
 * Session API Route
 * 
 * POST - Create a new session
 * GET - Get session by ID (via query param)
 */

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { sessions } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, placeTypes } = body;

    if (!name) {
      return NextResponse.json(
        { error: 'Session name is required' },
        { status: 400 }
      );
    }

    // Generate a short, URL-friendly ID
    const id = nanoid(10);
    
    // Session expires in 24 hours
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const newSession = {
      id,
      name,
      status: 'active' as const,
      placeTypes: placeTypes ? JSON.stringify(placeTypes) : null,
      createdAt: now,
      expiresAt,
    };

    await db.insert(sessions).values(newSession);

    return NextResponse.json({
      id: newSession.id,
      name: newSession.name,
      status: newSession.status,
      placeTypes: placeTypes || [],
      createdAt: newSession.createdAt.toISOString(),
      expiresAt: newSession.expiresAt.toISOString(),
      shareUrl: `${process.env.NEXT_PUBLIC_APP_URL}/session/${newSession.id}`,
    });
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json(
      { error: 'Failed to create session' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Session ID is required' },
        { status: 400 }
      );
    }

    const session = await db.query.sessions.findFirst({
      where: eq(sessions.id, id),
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    // Check if session has expired
    if (new Date(session.expiresAt) < new Date()) {
      return NextResponse.json(
        { error: 'Session has expired' },
        { status: 410 }
      );
    }

    return NextResponse.json({
      id: session.id,
      name: session.name,
      status: session.status,
      placeTypes: session.placeTypes ? JSON.parse(session.placeTypes) : [],
      selectedPlace: session.selectedPlace ? JSON.parse(session.selectedPlace) : null,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    console.error('Error fetching session:', error);
    return NextResponse.json(
      { error: 'Failed to fetch session' },
      { status: 500 }
    );
  }
}
