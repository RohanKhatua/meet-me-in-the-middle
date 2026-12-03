/**
 * Meeting search pipeline shared by Quick Mode and collaborative sessions:
 *
 *   participant locations
 *     -> fair central point (geometric median + min-max adjustment)
 *     -> nearby places of the requested types
 *     -> travel times from every participant to each candidate (one matrix call)
 *     -> candidates ranked by average travel time
 */

import { findOptimalMeetingPoint, type LatLng } from '@/lib/algorithm';
import {
  searchNearbyPlaces,
  getTravelTimeMatrix,
  MAX_MATRIX_DESTINATIONS,
  type PlaceResult,
  type PlaceType,
} from '@/lib/google-maps';

export interface MeetingOrigin {
  id: string;
  name: string;
  location: LatLng;
}

export interface ParticipantTravelTime {
  participantId: string;
  participantName: string;
  duration: number;
  distance: number;
  durationText: string;
  distanceText: string;
}

export interface PlaceWithTravel extends PlaceResult {
  travelTimes: ParticipantTravelTime[];
  /** Average travel time in seconds across participants with a route, or null if unknown. */
  avgDuration: number | null;
}

export interface MeetingSearchResult {
  center: LatLng;
  searchRadius: number;
  fairnessScore: number;
  places: PlaceWithTravel[];
}

export async function findMeetingPlaces(
  origins: MeetingOrigin[],
  placeTypes: PlaceType[],
  apiKey: string,
  options: { radius?: number } = {}
): Promise<MeetingSearchResult> {
  const meetingPoint = findOptimalMeetingPoint(origins.map(o => o.location));
  const searchRadius = options.radius ?? meetingPoint.searchRadius;

  const candidates = (
    await searchNearbyPlaces(meetingPoint.center, searchRadius, placeTypes, apiKey)
  ).slice(0, MAX_MATRIX_DESTINATIONS);

  let matrix: Awaited<ReturnType<typeof getTravelTimeMatrix>>;
  try {
    matrix = await getTravelTimeMatrix(
      origins.map(o => ({ id: o.id, location: o.location })),
      candidates.map(p => p.location),
      'driving',
      apiKey
    );
  } catch (error) {
    // Still return places (ranked by rating) if travel times are unavailable.
    console.error('Failed to get travel times:', error);
    matrix = candidates.map(() => []);
  }

  const namesById = new Map(origins.map(o => [o.id, o.name]));
  const places: PlaceWithTravel[] = candidates.map((place, i) => {
    const travelTimes = matrix[i].map(t => ({
      participantId: t.participantId,
      participantName: namesById.get(t.participantId) ?? 'Participant',
      duration: t.duration,
      distance: t.distance,
      durationText: t.durationText,
      distanceText: t.distanceText,
    }));
    const avgDuration = travelTimes.length
      ? travelTimes.reduce((sum, t) => sum + t.duration, 0) / travelTimes.length
      : null;
    return { ...place, travelTimes, avgDuration };
  });

  // Shortest average trip first; places without travel data go last.
  places.sort(
    (a, b) => (a.avgDuration ?? Infinity) - (b.avgDuration ?? Infinity)
  );

  return {
    center: meetingPoint.center,
    searchRadius,
    fairnessScore: meetingPoint.fairnessScore,
    places,
  };
}
