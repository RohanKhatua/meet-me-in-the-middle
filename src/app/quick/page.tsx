'use client';

/**
 * Quick Search Page
 *
 * One person enters everyone's starting points and gets suggestions,
 * without creating a shared session.
 */

import { useState, useCallback, useMemo } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { MapContainer } from '@/components/map';
import { PlaceCard, PlaceTypeSelector } from '@/components/places';
import { LocationInput } from '@/components/participants';
import { RouteSwatch } from '@/components/ui/RouteSwatch';
import { routeColor } from '@/lib/routeColors';
import type { PlaceType } from '@/lib/google-maps';
import type { LatLng } from '@/lib/algorithm';

interface LocationEntry {
  id: string;
  address: string;
  coords: { lat: number; lng: number } | null;
}

interface PlaceWithTravel {
  placeId: string;
  name: string;
  address: string;
  location: LatLng;
  rating?: number;
  userRatingsTotal?: number;
  priceLevel?: number;
  isOpen?: boolean;
  photos?: Array<{ url: string }>;
  travelTimes?: Array<{
    participantId: string;
    participantName?: string;
    duration: number;
    distance: number;
    durationText: string;
    distanceText: string;
  }>;
}

const MAX_LOCATIONS = 10;

/** "Andheri West, Mumbai, Maharashtra" -> "Andheri West" */
const shortName = (address: string, index: number) =>
  address.split(',')[0].trim() || `Start ${index + 1}`;

export default function QuickModePage() {
  const [locations, setLocations] = useState<LocationEntry[]>([
    { id: '1', address: '', coords: null },
    { id: '2', address: '', coords: null },
  ]);
  const [selectedTypes, setSelectedTypes] = useState<PlaceType[]>(['restaurant']);

  const [places, setPlaces] = useState<PlaceWithTravel[]>([]);
  const [center, setCenter] = useState<LatLng | null>(null);
  const [searchRadius, setSearchRadius] = useState(0);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addLocation = () => {
    if (locations.length >= MAX_LOCATIONS) return;
    setLocations(prev => [...prev, { id: String(Date.now()), address: '', coords: null }]);
  };

  const removeLocation = (id: string) => {
    if (locations.length <= 2) return;
    setLocations(prev => prev.filter(loc => loc.id !== id));
  };

  const updateLocation = useCallback(
    (id: string, address: string, coords: { lat: number; lng: number } | null) => {
      setLocations(prev => prev.map(loc => (loc.id === id ? { ...loc, address, coords } : loc)));
    },
    []
  );

  // Locations with coordinates, in order. The same order drives the API
  // origin ids (loc_0, loc_1, ...), the map markers and the route colours.
  const validLocations = useMemo(() => locations.filter(loc => loc.coords !== null), [locations]);

  const participants = useMemo(
    () =>
      validLocations.map((loc, index) => ({
        id: loc.id,
        name: shortName(loc.address, index),
        latitude: loc.coords!.lat,
        longitude: loc.coords!.lng,
      })),
    [validLocations]
  );

  const colorByLocationId = useMemo(
    () => Object.fromEntries(validLocations.map((loc, i) => [loc.id, routeColor(i)])),
    [validLocations]
  );

  const [resultColors, setResultColors] = useState<Record<string, string>>({});

  const handleSearch = async () => {
    if (validLocations.length < 2) {
      setError('Add at least two starting points, choosing each one from the address suggestions.');
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const res = await fetch('/api/quick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locations: validLocations.map((loc, index) => ({
            lat: loc.coords!.lat,
            lng: loc.coords!.lng,
            name: shortName(loc.address, index),
          })),
          placeTypes: selectedTypes,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || 'Search didn’t work this time. Try again in a moment.');
      }

      const data = (await res.json()) as {
        places?: PlaceWithTravel[];
        center: LatLng;
        searchRadius: number;
      };
      setPlaces(data.places || []);
      setCenter(data.center);
      setSearchRadius(data.searchRadius);
      setSelectedPlaceId(null);
      setResultColors(
        Object.fromEntries(validLocations.map((_, i) => [`loc_${i}`, routeColor(i)]))
      );
      setHasSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search didn’t work this time. Try again in a moment.');
    } finally {
      setIsSearching(false);
    }
  };

  const selectedPlace = places.find(p => p.placeId === selectedPlaceId);
  const maxDuration = Math.max(
    0,
    ...places.flatMap(p => (p.travelTimes ?? []).map(t => t.duration))
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6 sm:pt-12">
      <h1 className="heading">Quick search</h1>
      <p className="mt-2 max-w-[56ch] text-ink-soft">
        Type in where everyone is starting from and we’ll suggest places with
        balanced travel times. Nothing is saved or shared.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        {/* Inputs */}
        <div className="space-y-8">
          <fieldset>
            <legend className="label">Starting points</legend>
            <ul className="space-y-2.5">
              {locations.map((loc, index) => {
                const validIndex = validLocations.findIndex(v => v.id === loc.id);
                return (
                  <li key={loc.id} className="flex items-center gap-2.5">
                    <span className="w-6">
                      {validIndex >= 0 ? (
                        <RouteSwatch color={colorByLocationId[loc.id]} />
                      ) : (
                        <span aria-hidden className="ml-0.5 block h-1 w-4 rounded-full bg-rule" />
                      )}
                    </span>
                    <div className="flex-1">
                      <LocationInput
                        id={`start-${loc.id}`}
                        value={loc.address}
                        onChange={(val) => updateLocation(loc.id, val, null)}
                        onLocationSelect={(data) =>
                          updateLocation(loc.id, data.address, { lat: data.lat, lng: data.lng })
                        }
                        placeholder={`Starting point ${index + 1}`}
                      />
                    </div>
                    {locations.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeLocation(loc.id)}
                        aria-label={`Remove starting point ${index + 1}`}
                        className="rounded-md p-2 text-ink-soft hover:bg-surface hover:text-danger"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {locations.length < MAX_LOCATIONS && (
              <button type="button" onClick={addLocation} className="btn btn-quiet btn-sm mt-3">
                <Plus className="h-4 w-4" />
                Add a starting point
              </button>
            )}
          </fieldset>

          <PlaceTypeSelector selectedTypes={selectedTypes} onChange={setSelectedTypes} />

          <div>
            <button
              type="button"
              onClick={handleSearch}
              disabled={validLocations.length < 2 || selectedTypes.length === 0 || isSearching}
              className="btn w-full"
            >
              {isSearching && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSearching ? 'Finding places…' : 'Find places'}
            </button>
            {validLocations.length < 2 && (
              <p className="mt-2 text-sm text-ink-soft">
                Pick at least two addresses from the suggestions to search.
              </p>
            )}
            {error && (
              <p role="alert" className="notice-error mt-4">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Map and results */}
        <div className="space-y-6">
          <div className="h-[320px] overflow-hidden rounded-xl border-[1.5px] border-rule-soft lg:h-[380px]">
            <MapContainer
              participants={participants}
              center={center || undefined}
              searchRadius={searchRadius}
              selectedPlace={
                selectedPlace
                  ? { placeId: selectedPlace.placeId, name: selectedPlace.name, location: selectedPlace.location }
                  : undefined
              }
            />
          </div>

          {hasSearched ? (
            <section aria-labelledby="results-heading">
              <h2 id="results-heading" className="text-lg font-bold">
                {places.length === 0
                  ? 'No places found'
                  : `${places.length} places, shortest average trip first`}
              </h2>
              {places.length === 0 ? (
                <p className="mt-2 text-ink-soft">
                  Nothing matched near the meeting point. Try adding another place type.
                </p>
              ) : (
                <ol className="mt-4 space-y-3">
                  {places.map((place, i) => (
                    <li key={place.placeId}>
                      <PlaceCard
                        place={place}
                        rank={i + 1}
                        maxDuration={maxDuration}
                        colors={resultColors}
                        isSelected={place.placeId === selectedPlaceId}
                        onSelect={() =>
                          setSelectedPlaceId(place.placeId === selectedPlaceId ? null : place.placeId)
                        }
                        selectLabel="Show on map"
                        selectedLabel="Shown on map"
                      />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : (
            <p className="text-ink-soft">
              Suggestions appear here, ranked by average travel time, with each
              person’s trip shown in their colour.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
