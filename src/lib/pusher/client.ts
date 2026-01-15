'use client';

/**
 * Pusher Client Hook
 * 
 * React hook for subscribing to session events on the client
 */

import { useEffect, useCallback, useRef } from 'react';
import PusherClient from 'pusher-js';
import type { SessionEvent } from './server';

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
  onParticipantJoined?: (participant: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    address?: string;
  }) => void;
  onParticipantLeft?: (participantId: string) => void;
  onPlacesUpdated?: (data: {
    places: any[];
    center: { lat: number; lng: number };
    searchRadius: number;
  }) => void;
  onSessionCompleted?: (selectedPlace: any) => void;
}

/**
 * Hook to subscribe to session events
 */
export function useSessionChannel(
  sessionId: string | null,
  handlers: SessionEventHandlers
): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!sessionId) return;

    const client = getPusherClient();
    const channelName = `session-${sessionId}`;
    const channel = client.subscribe(channelName);

    channel.bind('participant-joined', (data: any) => {
      handlersRef.current.onParticipantJoined?.(data.participant);
    });

    channel.bind('participant-left', (data: any) => {
      handlersRef.current.onParticipantLeft?.(data.participantId);
    });

    channel.bind('places-updated', (data: any) => {
      handlersRef.current.onPlacesUpdated?.({
        places: data.places,
        center: data.center,
        searchRadius: data.searchRadius,
      });
    });

    channel.bind('session-completed', (data: any) => {
      handlersRef.current.onSessionCompleted?.(data.selectedPlace);
    });

    return () => {
      channel.unbind_all();
      client.unsubscribe(channelName);
    };
  }, [sessionId]);
}

/**
 * Disconnect the Pusher client (call on unmount if needed)
 */
export function disconnectPusher(): void {
  if (pusherClient) {
    pusherClient.disconnect();
    pusherClient = null;
  }
}
