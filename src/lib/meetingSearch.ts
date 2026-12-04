/**
 * Meeting search pipeline shared by Quick Mode and collaborative sessions:
 *
 *   participant locations
 *     -> fair central point (geometric median + min-max adjustment)
 *     -> nearby places of the requested types, widening the search when the
 *        exact midpoint is sparse (fields, highways, lakes)
 *     -> a shortlist that stays roughly fair by straight-line distance and
 *        favours established places over obscure ones
 *     -> travel times from every participant to each candidate (one matrix call)
 *     -> candidates ranked by the longest trip, then the average, with a small
 *        bonus for popular places
 */

import { findOptimalMeetingPoint, haversineDistance, type LatLng } from '@/lib/algorithm';
import {
  searchNearbyPlaces,
  getTravelTimeMatrix,
  MAX_MATRIX_DESTINATIONS,
  MAX_SEARCH_RADIUS,
  type PlaceResult,
  type PlaceType,
} from '@/lib/google-maps';

/** A place with at least this many reviews counts as established. */
const ESTABLISHED_REVIEWS = 50;
/** Widen the search when the first pass finds fewer established places than this. */
const MIN_ESTABLISHED = 6;
/**
 * Shortlisted places may make the farthest participant's straight-line trip at
 * most this much longer (as a fraction) than meeting at the exact midpoint.
 */
const MAX_DETOUR = 0.35;
/** Popularity bonus per decade of reviews, in seconds of travel time. */
const POPULARITY_SECONDS_PER_DECADE = 60;
const MAX_POPULARITY_BONUS = 180;

function reviewCount(place: PlaceResult): number {
  return place.userRatingsTotal ?? 0;
}

/** Rating weighted by how many people left it: 5.0 from 3 reviews ranks below 4.5 from 3,000. */
function popularity(place: PlaceResult): number {
  return (place.rating ?? 3) * Math.log10(1 + reviewCount(place));
}

function farthestDistance(point: LatLng, origins: LatLng[]): number {
  return Math.max(...origins.map(o => haversineDistance(point, o)));
}

function mergePlaces(...lists: PlaceResult[][]): PlaceResult[] {
  const byId = new Map<string, PlaceResult>();
  for (const place of lists.flat()) {
    if (!byId.has(place.placeId)) byId.set(place.placeId, place);
  }
  return [...byId.values()];
}

/**
 * Pick the candidates worth a Distance Matrix lookup: keep places that don't
 * push anyone much farther than the midpoint would, then prefer the popular ones.
 */
function shortlist(places: PlaceResult[], center: LatLng, origins: LatLng[]): PlaceResult[] {
  const baseline = Math.max(farthestDistance(center, origins), 1);
  const scored = places.map(place => ({
    place,
    detour: (farthestDistance(place.location, origins) - baseline) / baseline,
  }));

  const fair = scored.filter(s => s.detour <= MAX_DETOUR);
  const pool = fair.length >= MAX_MATRIX_DESTINATIONS
    ? fair
    : [...scored].sort((a, b) => a.detour - b.detour).slice(0, MAX_MATRIX_DESTINATIONS);

  return pool
    .sort((a, b) => popularity(b.place) - popularity(a.place) || a.detour - b.detour)
    .slice(0, MAX_MATRIX_DESTINATIONS)
    .map(s => s.place);
}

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
  const locations = origins.map(o => o.location);
  const meetingPoint = findOptimalMeetingPoint(locations);
  const { center } = meetingPoint;
  let searchRadius = options.radius ?? meetingPoint.searchRadius;

  let found = await searchNearbyPlaces(center, searchRadius, placeTypes, apiKey);

  // The exact midpoint often lands somewhere empty. Unless the caller pinned a
  // radius, look wider: Nearby Search ranks by prominence, so a bigger circle
  // surfaces the real neighbourhoods nearby, and the shortlist keeps it fair.
  const established = found.filter(p => reviewCount(p) >= ESTABLISHED_REVIEWS).length;
  if (options.radius === undefined && established < MIN_ESTABLISHED) {
    const reach = farthestDistance(center, locations);
    const widerRadius = Math.round(
      Math.min(MAX_SEARCH_RADIUS, Math.max(searchRadius * 2.5, reach * 0.4))
    );
    if (widerRadius > searchRadius) {
      const wider = await searchNearbyPlaces(center, widerRadius, placeTypes, apiKey);
      found = mergePlaces(found, wider);
      searchRadius = widerRadius;
    }
  }

  const candidates = shortlist(found, center, locations);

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

  // Ranking by average alone treats 5 + 35 min the same as 20 + 20, so the
  // longest trip leads. Popular places get up to a few minutes' head start.
  // Places missing a route for anyone go last.
  const cost = (place: PlaceWithTravel): number => {
    if (place.avgDuration === null || place.travelTimes.length < origins.length) {
      return Infinity;
    }
    const longest = Math.max(...place.travelTimes.map(t => t.duration));
    const bonus = Math.min(
      MAX_POPULARITY_BONUS,
      POPULARITY_SECONDS_PER_DECADE * Math.log10(1 + reviewCount(place))
    );
    return longest + 0.5 * place.avgDuration - bonus;
  };
  const costs = new Map(places.map(p => [p.placeId, cost(p)]));
  places.sort(
    (a, b) =>
      costs.get(a.placeId)! - costs.get(b.placeId)! ||
      (a.avgDuration ?? Infinity) - (b.avgDuration ?? Infinity) ||
      popularity(b) - popularity(a)
  );

  return {
    center,
    searchRadius,
    fairnessScore: meetingPoint.fairnessScore,
    places,
  };
}
