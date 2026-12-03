'use client';

/**
 * Pusher Client Hook
 *
 * React hook for subscribing to session events on the client
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import PusherClient from 'pusher-js';
import type { SessionEventPayloads, SessionParticipantPayload } from './server';
import type { PlaceDetails } from '@/lib/google-maps';

let pusherClient: PusherClient | null = null;

function getPusherClient(): PusherClient {
  if (!pusherClient) {
    pusherClient = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });
  }
  return pusherClient;
}

export interface SessionEventHandlers {
  onParticipantJoined?: (participant: SessionParticipantPayload) => void;
  onParticipantLeft?: (participantId: string) => void;
  onSessionCompleted?: (selectedPlace: PlaceDetails) => void;
}

/**
 * Hook to subscribe to session events
 */
export function useSessionChannel(
  sessionId: string | null,
  handlers: SessionEventHandlers
): void {
  // Keep the latest handlers without resubscribing on every render.
  const handlersRef = useRef(handlers);
  useLayoutEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!sessionId) return;

    const client = getPusherClient();
    const channelName = `session-${sessionId}`;
    const channel = client.subscribe(channelName);

    channel.bind('participant-joined', (data: SessionEventPayloads['participant-joined']) => {
      handlersRef.current.onParticipantJoined?.(data.participant);
    });

    channel.bind('participant-left', (data: SessionEventPayloads['participant-left']) => {
      handlersRef.current.onParticipantLeft?.(data.participantId);
    });

    channel.bind('session-completed', (data: SessionEventPayloads['session-completed']) => {
      handlersRef.current.onSessionCompleted?.(data.selectedPlace);
    });

    return () => {
      channel.unbind_all();
      client.unsubscribe(channelName);
    };
  }, [sessionId]);
}
