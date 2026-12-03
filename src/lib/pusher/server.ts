/**
 * Pusher Server Helpers
 *
 * Triggers real-time events through Pusher's HTTP API using fetch + node:crypto,
 * so it runs on both Node.js and Cloudflare Workers (the official `pusher`
 * SDK depends on Node's http stack).
 */

import { createHash, createHmac } from 'node:crypto';
import type { PlaceDetails } from '@/lib/google-maps';

export interface SessionParticipantPayload {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string | null;
}

export interface SessionEventPayloads {
  'participant-joined': { participant: SessionParticipantPayload };
  'participant-left': { participantId: string };
  'session-completed': { selectedPlace: PlaceDetails };
}

export type SessionEventName = keyof SessionEventPayloads;

/**
 * Get the channel name for a session
 */
export function getSessionChannel(sessionId: string): string {
  return `session-${sessionId}`;
}

function getConfig() {
  const appId = process.env.PUSHER_APP_ID;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const secret = process.env.PUSHER_SECRET;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!appId || !key || !secret || !cluster) {
    throw new Error('Pusher environment variables are not fully configured');
  }
  return { appId, key, secret, cluster };
}

/**
 * Trigger an event on a channel via the Pusher HTTP API.
 * https://pusher.com/docs/channels/library_auth_reference/rest-api/
 */
async function trigger<E extends SessionEventName>(
  channel: string,
  event: E,
  data: SessionEventPayloads[E]
): Promise<void> {
  const { appId, key, secret, cluster } = getConfig();
  const path = `/apps/${appId}/events`;
  const body = JSON.stringify({ name: event, channel, data: JSON.stringify(data) });

  // Parameters must be sorted by key for the signature.
  const params = new URLSearchParams({
    auth_key: key,
    auth_timestamp: Math.floor(Date.now() / 1000).toString(),
    auth_version: '1.0',
    body_md5: createHash('md5').update(body).digest('hex'),
  });
  const signature = createHmac('sha256', secret)
    .update(`POST\n${path}\n${params.toString()}`)
    .digest('hex');
  params.set('auth_signature', signature);

  const res = await fetch(`https://api-${cluster}.pusher.com${path}?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  if (!res.ok) {
    throw new Error(`Pusher trigger failed (${res.status}): ${await res.text()}`);
  }
}

/**
 * Broadcast an event to everyone in a session. Real-time delivery is best
 * effort: a Pusher outage must not fail the database write that preceded it,
 * since clients re-sync on load.
 */
export async function broadcastToSession<E extends SessionEventName>(
  sessionId: string,
  event: E,
  data: SessionEventPayloads[E]
): Promise<void> {
  try {
    await trigger(getSessionChannel(sessionId), event, data);
  } catch (error) {
    console.error(`Failed to broadcast ${event} for session ${sessionId}:`, error);
  }
}
