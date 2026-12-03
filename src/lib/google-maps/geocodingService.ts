/**
 * Google Geocoding Service
 * 
 * Handles address to coordinates conversion and vice versa
 */

import type { LatLng } from '../algorithm/centralPoint';

interface GeocodeResponse {
  status: string;
  results?: Array<{
    formatted_address: string;
    geometry: { location: LatLng };
    place_id: string;
    types?: string[];
  }>;
}

export interface GeocodingResult {
  formattedAddress: string;
  location: LatLng;
  placeId: string;
  types: string[];
}

/**
 * Convert an address string to coordinates
 */
export async function geocodeAddress(
  address: string,
  apiKey: string
): Promise<GeocodingResult | null> {
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', address);
  url.searchParams.set('key', apiKey);
  
  const response = await fetch(url.toString());
  const data = (await response.json()) as GeocodeResponse;
  
  if (data.status !== 'OK' || !data.results?.length) {
    return null;
  }
  
  const result = data.results[0];
  
  return {
    formattedAddress: result.formatted_address,
    location: {
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
    },
    placeId: result.place_id,
    types: result.types || [],
  };
}

/**
 * Convert coordinates to a human-readable address
 */
export async function reverseGeocode(
  location: LatLng,
  apiKey: string
): Promise<GeocodingResult | null> {
  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('latlng', `${location.lat},${location.lng}`);
  url.searchParams.set('key', apiKey);
  
  const response = await fetch(url.toString());
  const data = (await response.json()) as GeocodeResponse;
  
  if (data.status !== 'OK' || !data.results?.length) {
    return null;
  }
  
  const result = data.results[0];
  
  return {
    formattedAddress: result.formatted_address,
    location: {
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
    },
    placeId: result.place_id,
    types: result.types || [],
  };
}

/**
 * Validate and parse location input (can be address or lat,lng string)
 */
export async function parseLocationInput(
  input: string,
  apiKey: string
): Promise<GeocodingResult | null> {
  // Check if input looks like coordinates (lat,lng)
  const coordsMatch = input.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
  
  if (coordsMatch) {
    const lat = parseFloat(coordsMatch[1]);
    const lng = parseFloat(coordsMatch[2]);
    
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      // Valid coordinates, reverse geocode to get address
      const result = await reverseGeocode({ lat, lng }, apiKey);
      if (result) {
        return result;
      }
      
      // If reverse geocoding fails, return basic result
      return {
        formattedAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        location: { lat, lng },
        placeId: '',
        types: [],
      };
    }
  }
  
  // Otherwise, treat as address and geocode
  return geocodeAddress(input, apiKey);
}
