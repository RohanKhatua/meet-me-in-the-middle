'use client';

/**
 * Quick Search Page
 *
 * One person enters everyone's starting points and gets suggestions,
 * without creating a shared session. On wide screens the map stays pinned
 * beside the list, and after a search the form folds into a short summary
 * so the results are in view straight away.
 */

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { MapContainer } from '@/components/map';
import { PlaceCard, PlaceTypeSelector } from '@/components/places';
import { LocationInput } from '@/components/participants';
import { RouteSwatch } from '@/components/ui/RouteSwatch';
import { routeColor } from '@/lib/routeColors';
import { PLACE_TYPES, type PlaceType } from '@/lib/google-maps';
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

/** What the last successful search was for, shown once the form folds away. */
interface SearchSummary {
  starts: Array<{ name: string; color: string }>;
  types: PlaceType[];
}

const MAX_LOCATIONS = 10;

/** "Indiranagar, Bengaluru, Karnataka" -> "Indiranagar" */
const shortName = (address: string, index: number) =>
  address.split(',')[0].trim() || `Start ${index + 1}`;

const listFormat = new Intl.ListFormat('en-GB', { style: 'long', type: 'conjunction' });

/** ['restaurant', 'cafe'] -> "Restaurants and cafes" */
const describeTypes = (types: PlaceType[]) =>
  listFormat.format(
    types.map((t, i) => (i === 0 ? PLACE_TYPES[t].label : PLACE_TYPES[t].label.toLowerCase()))
  );

const inputId = (locationId: string) => `start-${locationId}`;
const cardId = (placeId: string) => `place-${placeId}`;

/** Whether a Google address-suggestion dropdown is open, so Enter picks a suggestion. */
const suggestionsOpen = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.pac-container')).some(
    (el) => el.offsetParent !== null && el.querySelector('.pac-item') !== null
  );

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
  const [resultColors, setResultColors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<SearchSummary | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasSearched = summary !== null;
  const showForm = !hasSearched || isEditing;

  // Element to focus once it has rendered (a new input, the results, ...)
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingFocus.current) return;
    document.getElementById(pendingFocus.current)?.focus();
    pendingFocus.current = null;
  });

  // The search as it was before "Edit search", so Cancel can put it back
  const editSnapshot = useRef<{ locations: LocationEntry[]; types: PlaceType[] } | null>(null);

  const addLocation = () => {
    if (locations.length >= MAX_LOCATIONS) return;
    const id = String(Date.now());
    pendingFocus.current = inputId(id);
    setLocations(prev => [...prev, { id, address: '', coords: null }]);
  };

  const removeLocation = (id: string) => {
    const index = locations.findIndex(loc => loc.id === id);
    const remaining = locations.filter(loc => loc.id !== id);
    if (remaining.length < 2) return;
    // Focus whichever input slid into the removed one's place
    pendingFocus.current = inputId(remaining[Math.min(index, remaining.length - 1)].id);
    setLocations(remaining);
  };

  const updateLocation = useCallback(
    (id: string, address: string, coords: { lat: number; lng: number } | null) => {
      setLocations(prev => prev.map(loc => (loc.id === id ? { ...loc, address, coords } : loc)));
    },
    []
  );

  const chooseLocation = (id: string, data: { address: string; lat: number; lng: number }) => {
    updateLocation(id, data.address, { lat: data.lat, lng: data.lng });
    // Move on to the next starting point that still needs an address
    const index = locations.findIndex(loc => loc.id === id);
    const nextEmpty = [...locations.slice(index + 1), ...locations.slice(0, index)].find(
      loc => !loc.coords
    );
    if (nextEmpty) pendingFocus.current = inputId(nextEmpty.id);
  };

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

  const canSearch = validLocations.length >= 2 && selectedTypes.length > 0 && !isSearching;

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
      setSummary({
        starts: validLocations.map((loc, i) => ({
          name: shortName(loc.address, i),
          color: routeColor(i),
        })),
        types: selectedTypes,
      });
      setIsEditing(false);
      pendingFocus.current = 'results-heading';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search didn’t work this time. Try again in a moment.');
    } finally {
      setIsSearching(false);
    }
  };

  const startEditing = () => {
    editSnapshot.current = { locations, types: selectedTypes };
    setIsEditing(true);
    setError(null);
    pendingFocus.current = inputId(locations[0].id);
  };

  const cancelEditing = () => {
    if (editSnapshot.current) {
      setLocations(editSnapshot.current.locations);
      setSelectedTypes(editSnapshot.current.types);
    }
    setIsEditing(false);
    setError(null);
    pendingFocus.current = 'edit-search';
  };

  // Up/Down (and Home/End) step through the results, and the map follows.
  const handleResultsKeyDown = (e: React.KeyboardEvent<HTMLOListElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const item = (e.target as HTMLElement).closest<HTMLElement>('li[data-index]');
    if (!item) return;

    const current = Number(item.dataset.index);
    const next =
      e.key === 'ArrowDown' ? current + 1
      : e.key === 'ArrowUp' ? current - 1
      : e.key === 'Home' ? 0
      : places.length - 1;
    if (next < 0 || next >= places.length) return;

    e.preventDefault();
    setSelectedPlaceId(places[next].placeId);
    document
      .getElementById(cardId(places[next].placeId))
      ?.querySelector<HTMLButtonElement>('button[aria-pressed]')
      ?.focus();
  };

  // Clicking a numbered pin highlights that place and brings its card into view
  const handlePinClick = useCallback((placeId: string) => {
    setSelectedPlaceId(placeId);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(cardId(placeId))
      ?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, []);

  const mapPlaces = useMemo(
    () => places.map(p => ({ placeId: p.placeId, name: p.name, location: p.location })),
    [places]
  );
  const selectedMapPlace = useMemo(
    () => mapPlaces.find(p => p.placeId === selectedPlaceId) ?? null,
    [mapPlaces, selectedPlaceId]
  );

  const maxDuration = Math.max(
    0,
    ...places.flatMap(p => (p.travelTimes ?? []).map(t => t.duration))
  );

  return (
    // Phones: search, map, results in one column. Laptops: search and results
    // on the left, the map pinned on the right at full height.
    <div className="mx-auto flex max-w-6xl flex-col px-4 pt-8 pb-16 sm:px-6 sm:pt-10 lg:grid lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:pt-6 lg:pb-6">
      <div className="lg:col-start-1 lg:row-start-1">
        <h1 className="heading">Quick search</h1>

        {showForm ? (
          <>
            {!hasSearched && (
              <p className="mt-2 max-w-[56ch] text-ink-soft">
                Type in where everyone is starting from and we’ll suggest places
                with balanced travel times. Nothing is saved or shared.
              </p>
            )}

            <form
              className="mt-6 space-y-7"
              onSubmit={(e) => {
                e.preventDefault();
                if (canSearch) handleSearch();
              }}
              // Capture phase, so this runs before the autocomplete closes its list
              onKeyDownCapture={(e) => {
                if (e.key === 'Enter' && e.target instanceof HTMLInputElement && suggestionsOpen()) {
                  e.preventDefault();
                }
              }}
            >
              <fieldset>
                <legend className="label">Starting points</legend>
                <ul className="space-y-2.5">
                  {locations.map((loc, index) => (
                    <li key={loc.id} className="flex items-center gap-2.5">
                      <span className="w-6">
                        {colorByLocationId[loc.id] ? (
                          <RouteSwatch color={colorByLocationId[loc.id]} />
                        ) : (
                          <span aria-hidden className="ml-0.5 block h-1 w-4 rounded-full bg-rule" />
                        )}
                      </span>
                      <div className="flex-1">
                        <LocationInput
                          id={inputId(loc.id)}
                          value={loc.address}
                          onChange={(val) => updateLocation(loc.id, val, null)}
                          onLocationSelect={(data) => chooseLocation(loc.id, data)}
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
                  ))}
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
                <div className="flex gap-3">
                  <button type="submit" disabled={!canSearch} className="btn flex-1">
                    {isSearching && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isSearching ? 'Finding places…' : 'Find places'}
                  </button>
                  {isEditing && (
                    <button type="button" onClick={cancelEditing} className="btn btn-quiet">
                      Cancel
                    </button>
                  )}
                </div>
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
            </form>
          </>
        ) : (
          summary && (
            <div className="panel mt-4 flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-bold">{describeTypes(summary.types)}</p>
                <ul
                  aria-label="Starting points"
                  className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-soft"
                >
                  {summary.starts.map((start, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: start.color }}
                      />
                      {start.name}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                id="edit-search"
                type="button"
                onClick={startEditing}
                className="btn btn-quiet btn-sm shrink-0"
              >
                Edit search
              </button>
            </div>
          )
        )}
      </div>

      {/* Results come before the map in the source so keyboard users reach them
          without tabbing through the map controls; phones show the map first. */}
      <div className="order-3 mt-8 lg:order-none lg:col-start-1 lg:row-start-2">
        {hasSearched ? (
          <section aria-labelledby="results-heading">
            <h2 id="results-heading" tabIndex={-1} className="text-lg font-bold">
              {places.length === 0
                ? 'No places found'
                : places.length === 1
                  ? '1 place found'
                  : `${places.length} places, fairest trips first`}
            </h2>
            {places.length === 0 ? (
              <p className="mt-2 text-ink-soft">
                Nothing matched near the meeting point. Edit the search to add
                another place type.
              </p>
            ) : (
              <>
                <p className="mt-1 hidden text-sm text-ink-soft lg:block">
                  Up and down arrow keys step through the list and show each
                  place on the map.
                </p>
                <ol className="mt-4 space-y-3" onKeyDown={handleResultsKeyDown}>
                  {places.map((place, i) => (
                    <li key={place.placeId} id={cardId(place.placeId)} data-index={i} className="scroll-mb-6">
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
              </>
            )}
          </section>
        ) : (
          <p className="text-ink-soft">
            Suggestions appear here, ranked by the longest trip anyone makes, with each
            person’s trip shown in their colour.
          </p>
        )}
      </div>

      <div className="order-2 mt-6 h-[300px] overflow-hidden rounded-xl border-[1.5px] border-rule-soft sm:h-[380px] lg:sticky lg:top-[calc(3.75rem+1px+1.5rem)] lg:order-none lg:col-start-2 lg:row-[1/span_2] lg:mt-0 lg:h-[calc(100dvh-3.75rem-1px-3rem)] lg:self-start">
        <MapContainer
          participants={participants}
          center={center || undefined}
          searchRadius={searchRadius}
          places={mapPlaces}
          selectedPlace={selectedMapPlace}
          onPlaceClick={handlePinClick}
        />
      </div>
    </div>
  );
}
