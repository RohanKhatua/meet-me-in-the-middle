/**
 * Quick Mode API
 * 
 * Calculates the central meeting point for a list of locations
 * and returns suggested places without creating a database session.
 */

import { NextRequest, NextResponse } from 'next/server';
import { findOptimalMeetingPoint } from '@/lib/algorithm';
import { searchNearbyPlaces } from '@/lib/google-maps';
import { getTravelTimes, formatDuration, formatDistance } from '@/lib/google-maps/routesService';
import type { PlaceType } from '@/lib/google-maps';

interface LocationInput {
  lat: number;
  lng: number;
  address?: string;
  name?: string;
}

interface QuickSearchRequest {
  locations: LocationInput[];
  placeTypes: PlaceType[];
}

export async function POST(request: NextRequest) {
  try {
    const body: QuickSearchRequest = await request.json();
    const { locations, placeTypes } = body;

    // Validate inputs
    if (!locations || !Array.isArray(locations) || locations.length < 2) {
      return NextResponse.json(
        { error: 'At least 2 locations are required' },
        { status: 400 }
      );
    }

    if (!placeTypes || !Array.isArray(placeTypes) || placeTypes.length === 0) {
      return NextResponse.json(
        { error: 'At least one place type is required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!;

    // Calculate the central meeting point
    const points = locations.map(loc => ({ lat: loc.lat, lng: loc.lng }));
    const { center, searchRadius } = findOptimalMeetingPoint(points);

    // Search for places of each type
    const placeResults: any[] = [];
    const seenPlaceIds = new Set<string>();

    for (const placeType of placeTypes.slice(0, 3)) {
      const places = await searchNearbyPlaces(
        center,
        Math.min(searchRadius, 25000),
        [placeType],
        apiKey
      );

      for (const place of places) {
        if (!seenPlaceIds.has(place.placeId)) {
          seenPlaceIds.add(place.placeId);
          placeResults.push(place);
        }
      }
    }

    // Get travel times for each place from all locations
    const placesWithTravel = await Promise.all(
      placeResults.slice(0, 10).map(async (place) => {
        // Prepare origins for travel time calculation
        const origins = locations.map((loc, index) => ({
          id: `loc_${index}`,
          location: { lat: loc.lat, lng: loc.lng },
        }));

        try {
          const travelResults = await getTravelTimes(
            origins,
            place.location,
            'driving',
            apiKey
          );

          // Map travel results to include participant names
          const travelTimes = travelResults.map((result, index) => ({
            participantId: result.participantId,
            participantName: locations[index]?.name || locations[index]?.address || `Location ${index + 1}`,
            duration: result.duration,
            distance: result.distance,
            durationText: result.durationText,
            distanceText: result.distanceText,
          }));

          // Calculate average travel time
          const validTimes = travelTimes.filter(t => t.duration > 0);
          const avgDuration = validTimes.length > 0
            ? validTimes.reduce((sum, t) => sum + t.duration, 0) / validTimes.length
            : 0;

          return {
            ...place,
            travelTimes,
            avgDuration,
          };
        } catch (err) {
          // If travel times fail, return place without travel info
          return {
            ...place,
            travelTimes: locations.map((loc, index) => ({
              participantId: `loc_${index}`,
              participantName: loc.name || loc.address || `Location ${index + 1}`,
              duration: 0,
              distance: 0,
              durationText: 'N/A',
              distanceText: 'N/A',
            })),
            avgDuration: 0,
          };
        }
      })
    );

    // Sort by average travel time
    placesWithTravel.sort((a, b) => a.avgDuration - b.avgDuration);

    return NextResponse.json({
      center,
      searchRadius,
      places: placesWithTravel,
      locationCount: locations.length,
    });
  } catch (error) {
    console.error('Quick search error:', error);
    return NextResponse.json(
      { error: 'Failed to search for places' },
      { status: 500 }
    );
  }
}
