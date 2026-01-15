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
  amusement_park: { label: 'Amusement Parks', icon: '🎢' },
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

/**
 * Search for places near a location using Google Places API
 */
export async function searchNearbyPlaces(
  center: LatLng,
  radius: number,
  types: PlaceType[],
  apiKey: string
): Promise<PlaceResult[]> {
  const typesParam = types.join('|');
  
  // Using Places API Nearby Search
  const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
  url.searchParams.set('location', `${center.lat},${center.lng}`);
  url.searchParams.set('radius', String(radius));
  url.searchParams.set('type', typesParam);
  url.searchParams.set('key', apiKey);
  
  const response = await fetch(url.toString());
  const data = await response.json();
  
  if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    console.error('Places API error:', data.status, data.error_message);
    throw new Error(`Places API error: ${data.status}`);
  }
  
  const results: PlaceResult[] = (data.results || []).map((place: any) => ({
    placeId: place.place_id,
    name: place.name,
    address: place.vicinity || place.formatted_address,
    location: {
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    },
    rating: place.rating,
    userRatingsTotal: place.user_ratings_total,
    priceLevel: place.price_level,
    types: place.types || [],
    isOpen: place.opening_hours?.open_now,
    photos: place.photos?.slice(0, 3).map((photo: any) => ({
      url: `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photo_reference=${photo.photo_reference}&key=${apiKey}`,
      attributions: photo.html_attributions || [],
    })),
  }));
  
  // Sort by rating (descending)
  results.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  
  return results;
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
  const data = await response.json();
  
  if (data.status !== 'OK') {
    throw new Error(`Place Details API error: ${data.status}`);
  }
  
  const place = data.result;
  
  return {
    placeId: place.place_id,
    name: place.name,
    address: place.formatted_address,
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
    photos: place.photos?.slice(0, 5).map((photo: any) => ({
      url: `https://maps.googleapis.com/maps/api/place/photo?maxwidth=800&photo_reference=${photo.photo_reference}&key=${apiKey}`,
      attributions: photo.html_attributions || [],
    })),
    reviews: place.reviews?.slice(0, 5).map((review: any) => ({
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
