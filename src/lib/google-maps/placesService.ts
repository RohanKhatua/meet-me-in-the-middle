/**
 * Google Places API Service
 * 
 * Handles nearby place search, place details, and place type utilities
 * using the Google Maps Places API (New)
 */

import type { LatLng } from '../algorithm/centralPoint';

// Supported place types for the app (subset of Google's supported types)
export const PLACE_TYPES = {
  restaurant: { label: 'Restaurants', icon: '🍽️' },
  cafe: { label: 'Cafes', icon: '☕' },
  bar: { label: 'Bars', icon: '🍺' },
  night_club: { label: 'Nightclubs', icon: '🎉' },
  park: { label: 'Parks', icon: '🌳' },
  movie_theater: { label: 'Cinemas', icon: '🎬' },
  bowling_alley: { label: 'Bowling', icon: '🎳' },
  shopping_mall: { label: 'Malls', icon: '🛍️' },
  museum: { label: 'Museums', icon: '🏛️' },
  library: { label: 'Libraries', icon: '📚' },
  gym: { label: 'Gyms', icon: '💪' },
  spa: { label: 'Spas', icon: '💆' },
  amusement_park: { label: 'Amusement parks', icon: '🎢' },
  zoo: { label: 'Zoos', icon: '🦁' },
  aquarium: { label: 'Aquariums', icon: '🐠' },
} as const;

export type PlaceType = keyof typeof PLACE_TYPES;

export interface PlacePhoto {
  url: string;
  attributions: string[];
}

export interface PlaceReview {
  authorName: string;
  authorPhoto?: string;
  rating: number;
  text: string;
  relativeTimeDescription: string;
}

export interface PlaceResult {
  placeId: string;
  name: string;
  address: string;
  location: LatLng;
  rating?: number;
  userRatingsTotal?: number;
  priceLevel?: number;
  types: string[];
  isOpen?: boolean;
  photos?: PlacePhoto[];
  distance?: number; // distance from center in meters
}

export interface PlaceDetails extends PlaceResult {
  phoneNumber?: string;
  website?: string;
  openingHours?: string[];
  reviews?: PlaceReview[];
  googleMapsUrl?: string;
}

// Raw shapes of the legacy Places web service responses we read from.
interface GooglePhoto {
  photo_reference: string;
  html_attributions?: string[];
}

interface GooglePlace {
  place_id: string;
  name: string;
  vicinity?: string;
  formatted_address?: string;
  geometry: { location: LatLng };
  rating?: number;
  user_ratings_total?: number;
  price_level?: number;
  types?: string[];
  opening_hours?: { open_now?: boolean; weekday_text?: string[] };
  photos?: GooglePhoto[];
  formatted_phone_number?: string;
  website?: string;
  url?: string;
  reviews?: Array<{
    author_name: string;
    profile_photo_url?: string;
    rating: number;
    text: string;
    relative_time_description: string;
  }>;
}

/** Max radius accepted by Nearby Search. */
export const MAX_SEARCH_RADIUS = 50000;

/** Nearby Search accepts one type per request, so at most this many are queried. */
const MAX_TYPES_PER_SEARCH = 3;

/**
 * Photos are served through /api/photo so the server API key never reaches
 * the browser.
 */
function toPhoto(photo: GooglePhoto, maxWidth: number): PlacePhoto {
  const params = new URLSearchParams({ ref: photo.photo_reference, w: String(maxWidth) });
  return {
    url: `/api/photo?${params}`,
    attributions: photo.html_attributions || [],
  };
}

async function searchNearbyByType(
  center: LatLng,
  radius: number,
  type: PlaceType,
  apiKey: string
): Promise<PlaceResult[]> {
  const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
  url.searchParams.set('location', `${center.lat},${center.lng}`);
  url.searchParams.set('radius', String(radius));
  url.searchParams.set('type', type);
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString());
  const data: { status: string; error_message?: string; results?: GooglePlace[] } =
    await response.json();

  if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    console.error('Places API error:', data.status, data.error_message);
    throw new Error(`Places API error: ${data.status}`);
  }

  return (data.results || []).map((place) => ({
    placeId: place.place_id,
    name: place.name,
    address: place.vicinity || place.formatted_address || '',
    location: {
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    },
    rating: place.rating,
    userRatingsTotal: place.user_ratings_total,
    priceLevel: place.price_level,
    types: place.types || [],
    isOpen: place.opening_hours?.open_now,
    photos: place.photos?.slice(0, 3).map((photo) => toPhoto(photo, 400)),
  }));
}

/**
 * Search for places near a location using Google Places API.
 *
 * Nearby Search only honours a single `type`, so each requested type is
 * queried separately (in parallel) and the results are merged and de-duplicated.
 */
export async function searchNearbyPlaces(
  center: LatLng,
  radius: number,
  types: PlaceType[],
  apiKey: string
): Promise<PlaceResult[]> {
  const clampedRadius = Math.min(Math.max(Math.round(radius), 1), MAX_SEARCH_RADIUS);
  const uniqueTypes = [...new Set(types)].slice(0, MAX_TYPES_PER_SEARCH);

  const resultsByType = await Promise.all(
    uniqueTypes.map((type) => searchNearbyByType(center, clampedRadius, type, apiKey))
  );

  const seen = new Set<string>();
  const results: PlaceResult[] = [];
  for (const place of resultsByType.flat()) {
    if (!seen.has(place.placeId)) {
      seen.add(place.placeId);
      results.push(place);
    }
  }

  // Sort by rating (descending)
  results.sort((a, b) => (b.rating || 0) - (a.rating || 0));

  return results;
}

/**
 * Narrow untrusted input to the supported place types.
 */
export function isPlaceType(value: unknown): value is PlaceType {
  return typeof value === 'string' && Object.hasOwn(PLACE_TYPES, value);
}

/**
 * Get detailed information about a specific place
 */
export async function getPlaceDetails(
  placeId: string,
  apiKey: string
): Promise<PlaceDetails> {
  const url = new URL('https://maps.googleapis.com/maps/api/place/details/json');
  url.searchParams.set('place_id', placeId);
  url.searchParams.set('fields', [
    'place_id',
    'name',
    'formatted_address',
    'geometry',
    'rating',
    'user_ratings_total',
    'price_level',
    'types',
    'opening_hours',
    'formatted_phone_number',
    'website',
    'reviews',
    'photos',
    'url',
  ].join(','));
  url.searchParams.set('key', apiKey);
  
  const response = await fetch(url.toString());
  const data: { status: string; result: GooglePlace } = await response.json();
  
  if (data.status !== 'OK') {
    throw new Error(`Place Details API error: ${data.status}`);
  }
  
  const place = data.result;
  
  return {
    placeId: place.place_id,
    name: place.name,
    address: place.formatted_address || '',
    location: {
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    },
    rating: place.rating,
    userRatingsTotal: place.user_ratings_total,
    priceLevel: place.price_level,
    types: place.types || [],
    isOpen: place.opening_hours?.open_now,
    phoneNumber: place.formatted_phone_number,
    website: place.website,
    openingHours: place.opening_hours?.weekday_text,
    googleMapsUrl: place.url,
    photos: place.photos?.slice(0, 5).map((photo) => toPhoto(photo, 800)),
    reviews: place.reviews?.slice(0, 5).map((review) => ({
      authorName: review.author_name,
      authorPhoto: review.profile_photo_url,
      rating: review.rating,
      text: review.text,
      relativeTimeDescription: review.relative_time_description,
    })),
  };
}

/**
 * Get available place types with their labels and icons
 */
export function getPlaceTypeOptions(): Array<{
  value: PlaceType;
  label: string;
  icon: string;
}> {
  return Object.entries(PLACE_TYPES).map(([value, { label, icon }]) => ({
    value: value as PlaceType,
    label,
    icon,
  }));
}
