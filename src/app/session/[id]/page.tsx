'use client';

/**
 * Session View Page
 * 
 * Main session interface where participants join, view the map,
 * see suggested places, and select a final meeting spot.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, X } from 'lucide-react';
import { MapContainer } from '@/components/map';
import { PlaceCard } from '@/components/places';
import { ParticipantList, LocationInput } from '@/components/participants';
import { Dialog } from '@/components/ui/Dialog';
import { CopyLinkField } from '@/components/ui/CopyLinkField';
import { routeColor } from '@/lib/routeColors';
import { useSessionChannel } from '@/lib/pusher/client';
import type { SessionParticipantPayload } from '@/lib/pusher/server';
import type { PlaceDetails, PlaceType } from '@/lib/google-maps';
import type { LatLng } from '@/lib/algorithm';

interface Participant {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string | null;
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

interface SessionData {
  id: string;
  name: string;
  status: string;
  placeTypes: PlaceType[];
  selectedPlace?: PlaceDetails | null;
}

export default function SessionPage() {
  const params = useParams();
  const sessionId = params.id as string;

  // Session state
  const [session, setSession] = useState<SessionData | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [currentParticipantId, setCurrentParticipantId] = useState<string | null>(null);
  const [places, setPlaces] = useState<PlaceWithTravel[]>([]);
  const [center, setCenter] = useState<LatLng | null>(null);
  const [searchRadius, setSearchRadius] = useState(0);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showCompletedModal, setShowCompletedModal] = useState(false);

  // Join form state
  const [joinName, setJoinName] = useState('');
  const [joinLocation, setJoinLocation] = useState('');
  const [joinCoords, setJoinCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Real-time event handlers
  const handleParticipantJoined = useCallback((participant: SessionParticipantPayload) => {
    setParticipants(prev => {
      if (prev.find(p => p.id === participant.id)) return prev;
      return [...prev, participant];
    });
  }, []);

  const handleParticipantLeft = useCallback((participantId: string) => {
    setParticipants(prev => prev.filter(p => p.id !== participantId));
  }, []);

  const handleSessionCompleted = useCallback((selectedPlace: PlaceDetails) => {
    setSession(prev => prev ? { ...prev, status: 'completed', selectedPlace } : null);
    setShowCompletedModal(true);
  }, []);

  // Subscribe to real-time updates
  useSessionChannel(sessionId, {
    onParticipantJoined: handleParticipantJoined,
    onParticipantLeft: handleParticipantLeft,
    onSessionCompleted: handleSessionCompleted,
  });

  // Load session data
  useEffect(() => {
    async function loadSession() {
      try {
        // Get session info
        const sessionRes = await fetch(`/api/sessions?id=${sessionId}`);
        if (!sessionRes.ok) {
          if (sessionRes.status === 404) {
            setError('This session doesn’t exist');
          } else if (sessionRes.status === 410) {
            setError('This session has expired');
          } else {
            setError('This session didn’t load');
          }
          return;
        }
        const sessionData = (await sessionRes.json()) as SessionData;
        setSession(sessionData);

        if (sessionData.selectedPlace) {
          setShowCompletedModal(true);
        }

        // Get participants
        const participantsRes = await fetch(`/api/sessions/${sessionId}/participants`);
        let loadedParticipants: Participant[] = [];
        if (participantsRes.ok) {
          const participantsData = (await participantsRes.json()) as { participants?: Participant[] };
          loadedParticipants = participantsData.participants || [];
          setParticipants(loadedParticipants);
        }

        // Check if current user is already a participant (from localStorage).
        // Ignore a stale ID left behind after leaving or removal.
        const storageKey = `session_${sessionId}_participant`;
        const storedParticipantId = localStorage.getItem(storageKey);
        if (storedParticipantId && loadedParticipants.some(p => p.id === storedParticipantId)) {
          setCurrentParticipantId(storedParticipantId);
        } else {
          if (storedParticipantId) localStorage.removeItem(storageKey);
          if (sessionData.status === 'active') setShowJoinModal(true);
        }
      } catch {
        setError('This session didn’t load');
      } finally {
        setIsLoading(false);
      }
    }

    loadSession();
  }, [sessionId]);

  // Search for places whenever the participant count changes (>= 2)
  const placeTypesKey = session?.placeTypes.join(',');
  const participantCount = participants.length;
  useEffect(() => {
    if (participantCount < 2 || placeTypesKey === undefined) return;

    // Drop responses from superseded searches when people join/leave quickly.
    const controller = new AbortController();

    async function searchPlaces() {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/sessions/${sessionId}/places?types=${encodeURIComponent(placeTypesKey ?? '')}`,
          { signal: controller.signal }
        );
        setSearchFailed(!res.ok);
        if (res.ok) {
          const data = (await res.json()) as {
            places?: PlaceWithTravel[];
            center: LatLng;
            searchRadius: number;
          };
          setPlaces(data.places || []);
          setCenter(data.center);
          setSearchRadius(data.searchRadius);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error('Failed to search places:', err);
          setSearchFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }

    searchPlaces();
    return () => controller.abort();
  }, [participantCount, sessionId, placeTypesKey]);

  // Join session handler
  const handleJoinSession = async () => {
    if (!joinName.trim() || !joinCoords) return;

    setIsJoining(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/participants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: joinName.trim(),
          latitude: joinCoords.lat,
          longitude: joinCoords.lng,
          address: joinLocation,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || 'You weren’t added to the session. Try again.');
      }

      const data = (await res.json()) as Participant;
      setCurrentParticipantId(data.id);
      localStorage.setItem(`session_${sessionId}_participant`, data.id);
      // Only add if not already present (Pusher event may have already added it)
      setParticipants(prev => {
        if (prev.find(p => p.id === data.id)) return prev;
        return [...prev, data];
      });
      setShowJoinModal(false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'You weren’t added to the session. Try again.');
    } finally {
      setIsJoining(false);
    }
  };

  // Leave session handler
  const handleLeaveSession = async () => {
    if (!currentParticipantId) return;

    try {
      await fetch(
        `/api/sessions/${sessionId}/participants?participantId=${currentParticipantId}`,
        { method: 'DELETE' }
      );
      localStorage.removeItem(`session_${sessionId}_participant`);
      setCurrentParticipantId(null);
      setParticipants(prev => prev.filter(p => p.id !== currentParticipantId));
      setShowJoinModal(true);
    } catch (err) {
      console.error('Failed to leave session:', err);
    }
  };

  // Complete session handler
  const handleCompleteSession = async () => {
    if (!selectedPlaceId) return;

    setIsCompleting(true);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId: selectedPlaceId }),
      });

      if (!res.ok) throw new Error('Failed to confirm');

      const data = (await res.json()) as { selectedPlace: PlaceDetails };
      setSession(prev => prev ? { ...prev, status: 'completed', selectedPlace: data.selectedPlace } : null);
      setShowCompletedModal(true);
    } catch {
      setError('The place wasn’t confirmed. Try again.');
    } finally {
      setIsCompleting(false);
    }
  };

  const colors = useMemo(
    () => Object.fromEntries(participants.map((p, i) => [p.id, routeColor(i)])),
    [participants]
  );

  const mapPlaces = useMemo(
    () => places.map(p => ({ placeId: p.placeId, name: p.name, location: p.location })),
    [places]
  );

  // A pin on the map picks that suggestion and brings its card into view.
  const handlePinClick = useCallback((placeId: string) => {
    setSelectedPlaceId(placeId);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(`place-${placeId}`)
      ?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }, []);

  if (isLoading) {
    return (
      <p className="mx-auto max-w-6xl px-4 pt-16 text-ink-soft sm:px-6" role="status">
        Loading session…
      </p>
    );
  }

  if (error && !session) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-16 pb-20 sm:px-6">
        <h1 className="heading">{error}</h1>
        <p className="mt-3 text-ink-soft">
          Sessions last 24 hours. Check the link with whoever sent it, or start a new one.
        </p>
        <Link href="/session/new" className="btn mt-6">
          Start a session
        </Link>
      </div>
    );
  }

  const shareUrl = typeof window === 'undefined' ? '' : `${window.location.origin}/session/${sessionId}`;
  const isActive = session?.status === 'active';
  const hasJoined = currentParticipantId !== null;
  const selectedPlace = places.find(p => p.placeId === selectedPlaceId);
  const decidedPlace = session?.selectedPlace ?? null;
  const maxDuration = Math.max(
    0,
    ...places.flatMap(p => (p.travelTimes ?? []).map(t => t.duration))
  );

  return (
    <div
      className={`mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10 ${
        isActive && selectedPlace ? 'pb-40 lg:pb-20' : 'pb-20'
      }`}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="heading break-words">{session?.name}</h1>
          <p className="mt-1 text-ink-soft">
            {decidedPlace
              ? `Decided: ${decidedPlace.name}`
              : 'Suggestions update as people join or leave.'}
          </p>
        </div>
        {isActive && !hasJoined && (
          <button type="button" onClick={() => setShowJoinModal(true)} className="btn">
            Join this session
          </button>
        )}
      </div>

      {error && !showJoinModal && (
        <div role="alert" className="notice-error mt-6 flex items-start justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss message" className="-m-1 rounded p-1 hover:bg-white/60">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {decidedPlace && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border-[1.5px] border-ink bg-surface p-5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-soft">You’re meeting at</p>
            <p className="text-xl font-extrabold tracking-tight">{decidedPlace.name}</p>
            <p className="truncate text-sm text-ink-soft">{decidedPlace.address}</p>
          </div>
          <a
            href={decidedPlace.googleMapsUrl || `https://www.google.com/maps/place/?q=place_id:${decidedPlace.placeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            Open in Google Maps
          </a>
        </div>
      )}

      {/*
        Phones: map, then suggestions, then who's coming, in one column.
        Large screens: map and people stay in view on the left, suggestions scroll on the right.
        minmax(0, …) columns let long, truncated addresses shrink instead of widening the page.
      */}
      <div className="mt-6 flex flex-col gap-8 sm:mt-8 lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-start lg:gap-10">
        {/* Map and people */}
        <div className="contents lg:sticky lg:top-20 lg:block lg:space-y-6">
          <div className="h-[300px] min-w-0 overflow-hidden rounded-xl border-[1.5px] border-rule-soft sm:h-[360px] lg:h-[460px]">
            <MapContainer
              participants={participants}
              center={center || undefined}
              searchRadius={searchRadius}
              places={mapPlaces}
              onPlaceClick={isActive ? handlePinClick : undefined}
              selectedPlace={
                selectedPlace
                  ? { placeId: selectedPlace.placeId, name: selectedPlace.name, location: selectedPlace.location }
                  : decidedPlace
                    ? { placeId: decidedPlace.placeId, name: decidedPlace.name, location: decidedPlace.location }
                    : undefined
              }
            />
          </div>
          <div className="order-last min-w-0 lg:order-none">
            <ParticipantList
              participants={participants}
              currentParticipantId={currentParticipantId || undefined}
              onRemove={isActive ? handleLeaveSession : undefined}
            />
          </div>
        </div>

        {/* Suggestions */}
        <section aria-labelledby="suggestions-heading" className="min-w-0">
          {participants.length < 2 ? (
            <div className="panel p-5 sm:p-6">
              <h2 id="suggestions-heading" className="text-xl font-bold">
                Waiting for one more person
              </h2>
              <p className="mt-2 text-ink-soft">
                Suggestions appear once at least two people have added where they’re
                starting from. Send them this link.
              </p>
              <div className="mt-5">
                <CopyLinkField url={shareUrl} />
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="suggestions-heading" className="text-xl font-bold">
                  Suggested places
                </h2>
                {!isSearching && places.length > 0 && (
                  <span className="text-sm text-ink-soft">Shortest average trip first</span>
                )}
              </div>

              {isActive && selectedPlace && (
                // Phones: a bar fixed to the bottom of the screen, reachable from any card.
                // Large screens: a panel above the list.
                <div className="fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-ink bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(24_33_58/0.12)] lg:static lg:mt-4 lg:rounded-xl lg:border-[1.5px] lg:p-4 lg:shadow-none">
                  <p className="text-sm text-ink-soft">
                    <span className="lg:hidden">Confirming tells everyone where you’re meeting.</span>
                    <span className="hidden lg:inline">
                      Confirming tells everyone in the session where you’re meeting.
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={handleCompleteSession}
                    disabled={isCompleting}
                    className="btn mt-2 w-full lg:mt-3 lg:w-auto"
                  >
                    {isCompleting && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
                    <span className="truncate">
                      {isCompleting ? 'Confirming…' : `Confirm ${selectedPlace.name}`}
                    </span>
                  </button>
                </div>
              )}

              {isSearching ? (
                <p className="mt-4 flex items-center gap-2 text-ink-soft" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking travel times for everyone…
                </p>
              ) : searchFailed ? (
                <p className="notice-error mt-4" role="alert">
                  Suggestions didn’t load. Refresh the page to try again.
                </p>
              ) : places.length === 0 ? (
                <p className="mt-4 text-ink-soft">
                  No places found near the meeting point. The session’s place types may
                  not exist in this area.
                </p>
              ) : (
                <ol className="mt-4 space-y-3">
                  {places.map((place, i) => (
                    <li key={place.placeId} id={`place-${place.placeId}`} className="scroll-mt-20 scroll-mb-36 lg:scroll-mb-6">
                      <PlaceCard
                        place={place}
                        rank={i + 1}
                        maxDuration={maxDuration}
                        colors={colors}
                        isSelected={place.placeId === selectedPlaceId}
                        onSelect={
                          isActive
                            ? () => setSelectedPlaceId(place.placeId === selectedPlaceId ? null : place.placeId)
                            : undefined
                        }
                      />
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </section>
      </div>

      <Dialog
        open={showJoinModal}
        title={`Join ${session?.name ?? 'this session'}`}
        description="Add your name and where you’re starting from. Only people with the link can see it."
        onClose={() => {
          setShowJoinModal(false);
          setError(null);
        }}
      >
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            handleJoinSession();
          }}
        >
          <div>
            <label htmlFor="join-name" className="label">
              Your name
            </label>
            <input
              id="join-name"
              type="text"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Asha"
              maxLength={60}
              className="field"
            />
          </div>

          <div>
            <label htmlFor="join-location" className="label">
              Where are you starting from?
            </label>
            <LocationInput
              id="join-location"
              value={joinLocation}
              onChange={(value) => {
                setJoinLocation(value);
                setJoinCoords(null);
              }}
              onLocationSelect={(loc) => {
                setJoinLocation(loc.address);
                setJoinCoords({ lat: loc.lat, lng: loc.lng });
              }}
            />
            {!joinCoords && joinLocation.trim() && (
              <p className="mt-1.5 text-sm text-ink-soft">Choose an address from the suggestions.</p>
            )}
          </div>

          {error && (
            <p role="alert" className="notice-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!joinName.trim() || !joinCoords || isJoining}
            className="btn w-full"
          >
            {isJoining && <Loader2 className="h-4 w-4 animate-spin" />}
            {isJoining ? 'Joining…' : 'Join session'}
          </button>
        </form>
      </Dialog>

      <Dialog
        open={showCompletedModal && !!decidedPlace}
        title={decidedPlace ? `You’re meeting at ${decidedPlace.name}` : ''}
        description={decidedPlace?.address}
        onClose={() => setShowCompletedModal(false)}
      >
        <a
          href={decidedPlace?.googleMapsUrl || `https://www.google.com/maps/place/?q=place_id:${decidedPlace?.placeId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn w-full"
        >
          Open in Google Maps
        </a>
      </Dialog>
    </div>
  );
}
