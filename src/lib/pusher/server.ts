/**
 * Pusher Server Configuration
 * 
 * Server-side Pusher client for triggering real-time events
 */

import Pusher from 'pusher';

let pusherInstance: Pusher | null = null;

function getPusher(): Pusher {
  if (!pusherInstance) {
    pusherInstance = new Pusher({
      appId: process.env.PUSHER_APP_ID!,
      key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
      secret: process.env.PUSHER_SECRET!,
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      useTLS: true,
    });
  }
  return pusherInstance;
}

// Event types for type safety
export interface ParticipantJoinedEvent {
  type: 'participant-joined';
  participant: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    address?: string;
  };
}

export interface ParticipantLeftEvent {
  type: 'participant-left';
  participantId: string;
}

export interface PlacesUpdatedEvent {
  type: 'places-updated';
  places: any[]; // PlaceResult[]
  center: { lat: number; lng: number };
  searchRadius: number;
}

export interface SessionCompletedEvent {
  type: 'session-completed';
  selectedPlace: any; // PlaceDetails
}

export type SessionEvent =
  | ParticipantJoinedEvent
  | ParticipantLeftEvent
  | PlacesUpdatedEvent
  | SessionCompletedEvent;

/**
 * Get the channel name for a session
 */
export function getSessionChannel(sessionId: string): string {
  return `session-${sessionId}`;
}

/**
 * Broadcast that a participant has joined the session
 */
export async function broadcastParticipantJoined(
  sessionId: string,
  participant: ParticipantJoinedEvent['participant']
): Promise<void> {
  const pusher = getPusher();
  const channel = getSessionChannel(sessionId);
  
  await pusher.trigger(channel, 'participant-joined', {
    type: 'participant-joined',
    participant,
  } satisfies ParticipantJoinedEvent);
}

/**
 * Broadcast that a participant has left the session
 */
export async function broadcastParticipantLeft(
  sessionId: string,
  participantId: string
): Promise<void> {
  const pusher = getPusher();
  const channel = getSessionChannel(sessionId);
  
  await pusher.trigger(channel, 'participant-left', {
    type: 'participant-left',
    participantId,
  } satisfies ParticipantLeftEvent);
}

/**
 * Broadcast updated places list (when participants join/leave)
 */
export async function broadcastPlacesUpdated(
  sessionId: string,
  places: any[],
  center: { lat: number; lng: number },
  searchRadius: number
): Promise<void> {
  const pusher = getPusher();
  const channel = getSessionChannel(sessionId);
  
  await pusher.trigger(channel, 'places-updated', {
    type: 'places-updated',
    places,
    center,
    searchRadius,
  } satisfies PlacesUpdatedEvent);
}

/**
 * Broadcast that the session has been completed with a selected place
 */
export async function broadcastSessionCompleted(
  sessionId: string,
  selectedPlace: any
): Promise<void> {
  const pusher = getPusher();
  const channel = getSessionChannel(sessionId);
  
  await pusher.trigger(channel, 'session-completed', {
    type: 'session-completed',
    selectedPlace,
  } satisfies SessionCompletedEvent);
}
