/**
 * Google Routes/Directions API Service
 * 
 * Handles route calculations, travel time/distance matrix, and polyline decoding
 */

import type { LatLng } from '../algorithm/centralPoint';

export type TravelMode = 'driving' | 'walking' | 'bicycling' | 'transit';

export interface RouteInfo {
  distance: number; // meters
  duration: number; // seconds
  distanceText: string;
  durationText: string;
  polyline: string; // encoded polyline
}

export interface RouteStep {
  instruction: string;
  distance: string;
  duration: string;
}

export interface DetailedRoute extends RouteInfo {
  steps: RouteStep[];
  startAddress: string;
  endAddress: string;
}

export interface TravelTimeResult {
  participantId: string;
  origin: LatLng;
  distance: number;
  duration: number;
  distanceText: string;
  durationText: string;
}

/**
 * Get directions between two points
 */
export async function getDirections(
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode,
  apiKey: string
): Promise<DetailedRoute> {
  const url = new URL('https://maps.googleapis.com/maps/api/directions/json');
  url.searchParams.set('origin', `${origin.lat},${origin.lng}`);
  url.searchParams.set('destination', `${destination.lat},${destination.lng}`);
  url.searchParams.set('mode', mode);
  url.searchParams.set('key', apiKey);
  
  const response = await fetch(url.toString());
  const data = await response.json();
  
  if (data.status !== 'OK') {
    throw new Error(`Directions API error: ${data.status}`);
  }
  
  const route = data.routes[0];
  const leg = route.legs[0];
  
  return {
    distance: leg.distance.value,
    duration: leg.duration.value,
    distanceText: leg.distance.text,
    durationText: leg.duration.text,
    polyline: route.overview_polyline.points,
    startAddress: leg.start_address,
    endAddress: leg.end_address,
    steps: leg.steps.map((step: any) => ({
      instruction: step.html_instructions.replace(/<[^>]*>/g, ''),
      distance: step.distance.text,
      duration: step.duration.text,
    })),
  };
}

/**
 * Get travel times from multiple origins to a single destination
 * Uses the Distance Matrix API
 */
export async function getTravelTimes(
  origins: Array<{ id: string; location: LatLng }>,
  destination: LatLng,
  mode: TravelMode,
  apiKey: string
): Promise<TravelTimeResult[]> {
  if (origins.length === 0) return [];
  
  const originsParam = origins
    .map(o => `${o.location.lat},${o.location.lng}`)
    .join('|');
  
  const url = new URL('https://maps.googleapis.com/maps/api/distancematrix/json');
  url.searchParams.set('origins', originsParam);
  url.searchParams.set('destinations', `${destination.lat},${destination.lng}`);
  url.searchParams.set('mode', mode);
  url.searchParams.set('key', apiKey);
  
  const response = await fetch(url.toString());
  const data = await response.json();
  
  if (data.status !== 'OK') {
    throw new Error(`Distance Matrix API error: ${data.status}`);
  }
  
  const results: TravelTimeResult[] = [];
  
  data.rows.forEach((row: any, index: number) => {
    const element = row.elements[0];
    if (element.status === 'OK') {
      results.push({
        participantId: origins[index].id,
        origin: origins[index].location,
        distance: element.distance.value,
        duration: element.duration.value,
        distanceText: element.distance.text,
        durationText: element.duration.text,
      });
    }
  });
  
  return results;
}

/**
 * Decode a Google Maps encoded polyline string into an array of LatLng points
 * Based on the Google Polyline Algorithm
 */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  
  while (index < encoded.length) {
    // Decode latitude
    let shift = 0;
    let result = 0;
    let byte: number;
    
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    
    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;
    
    // Decode longitude
    shift = 0;
    result = 0;
    
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    
    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += deltaLng;
    
    points.push({
      lat: lat / 1e5,
      lng: lng / 1e5,
    });
  }
  
  return points;
}

/**
 * Encode an array of LatLng points into a Google Maps polyline string
 */
export function encodePolyline(points: LatLng[]): string {
  let encoded = '';
  let prevLat = 0;
  let prevLng = 0;
  
  for (const point of points) {
    const lat = Math.round(point.lat * 1e5);
    const lng = Math.round(point.lng * 1e5);
    
    encoded += encodeNumber(lat - prevLat);
    encoded += encodeNumber(lng - prevLng);
    
    prevLat = lat;
    prevLng = lng;
  }
  
  return encoded;
}

function encodeNumber(num: number): string {
  let encoded = '';
  let value = num < 0 ? ~(num << 1) : num << 1;
  
  while (value >= 0x20) {
    encoded += String.fromCharCode((0x20 | (value & 0x1f)) + 63);
    value >>= 5;
  }
  
  encoded += String.fromCharCode(value + 63);
  return encoded;
}

/**
 * Format duration in seconds to human-readable string
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} sec`;
  }
  
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }
  
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (remainingMinutes === 0) {
    return `${hours} hr`;
  }
  
  return `${hours} hr ${remainingMinutes} min`;
}

/**
 * Format distance in meters to human-readable string
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  
  const km = meters / 1000;
  if (km < 10) {
    return `${km.toFixed(1)} km`;
  }
  
  return `${Math.round(km)} km`;
}
