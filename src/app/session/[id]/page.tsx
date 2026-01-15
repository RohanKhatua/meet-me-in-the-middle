'use client';

/**
 * Session View Page
 * 
 * Main session interface where participants join, view the map,
 * see suggested places, and select a final meeting spot.
 */

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Share2, 
  Copy, 
  Check, 
  Loader2, 
  MapPin, 
  AlertCircle,
  RefreshCw,
  X 
} from 'lucide-react';
import { MapContainer } from '@/components/map';
import { PlaceCard, PlaceTypeSelector } from '@/components/places';
import { ParticipantList, LocationInput } from '@/components/participants';
import { useSessionChannel } from '@/lib/pusher/client';
import type { PlaceType } from '@/lib/google-maps';
import type { LatLng } from '@/lib/algorithm';

interface Participant {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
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
  selectedPlace?: any;
}

export default function SessionPage() {
  const params = useParams();
  const router = useRouter();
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
  const [isCompleting, setIsCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showCompletedModal, setShowCompletedModal] = useState(false);

  // Join form state
  const [joinName, setJoinName] = useState('');
  const [joinLocation, setJoinLocation] = useState('');
  const [joinCoords, setJoinCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Real-time event handlers
  const handleParticipantJoined = useCallback((participant: any) => {
    setParticipants(prev => {
      if (prev.find(p => p.id === participant.id)) return prev;
      return [...prev, participant];
    });
  }, []);

  const handleParticipantLeft = useCallback((participantId: string) => {
    setParticipants(prev => prev.filter(p => p.id !== participantId));
  }, []);

  const handlePlacesUpdated = useCallback((data: any) => {
    setPlaces(data.places || []);
    setCenter(data.center);
    setSearchRadius(data.searchRadius);
  }, []);

  const handleSessionCompleted = useCallback((selectedPlace: any) => {
    setSession(prev => prev ? { ...prev, status: 'completed', selectedPlace } : null);
    setShowCompletedModal(true);
  }, []);

  // Subscribe to real-time updates
  useSessionChannel(sessionId, {
    onParticipantJoined: handleParticipantJoined,
    onParticipantLeft: handleParticipantLeft,
    onPlacesUpdated: handlePlacesUpdated,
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
            setError('Session not found');
          } else if (sessionRes.status === 410) {
            setError('This session has expired');
          } else {
            setError('Failed to load session');
          }
          return;
        }
        const sessionData = await sessionRes.json();
        setSession(sessionData);

        if (sessionData.selectedPlace) {
          setShowCompletedModal(true);
        }

        // Get participants
        const participantsRes = await fetch(`/api/sessions/${sessionId}/participants`);
        if (participantsRes.ok) {
          const participantsData = await participantsRes.json();
          setParticipants(participantsData.participants || []);
        }

        // Check if current user is already a participant (from localStorage)
        const storedParticipantId = localStorage.getItem(`session_${sessionId}_participant`);
        if (storedParticipantId) {
          setCurrentParticipantId(storedParticipantId);
        } else {
          setShowJoinModal(true);
        }
      } catch (err) {
        setError('Failed to load session');
      } finally {
        setIsLoading(false);
      }
    }

    loadSession();
  }, [sessionId]);

  // Search for places when participants >= 2
  useEffect(() => {
    async function searchPlaces() {
      if (participants.length < 2 || !session) return;
      
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/sessions/${sessionId}/places?types=${session.placeTypes.join(',')}`
        );
        if (res.ok) {
          const data = await res.json();
          setPlaces(data.places || []);
          setCenter(data.center);
          setSearchRadius(data.searchRadius);
        }
      } catch (err) {
        console.error('Failed to search places:', err);
      } finally {
        setIsSearching(false);
      }
    }

    searchPlaces();
  }, [participants.length, sessionId, session?.placeTypes]);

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

      if (!res.ok) throw new Error('Failed to join');

      const data = await res.json();
      setCurrentParticipantId(data.id);
      localStorage.setItem(`session_${sessionId}_participant`, data.id);
      // Only add if not already present (Pusher event may have already added it)
      setParticipants(prev => {
        if (prev.find(p => p.id === data.id)) return prev;
        return [...prev, data];
      });
      setShowJoinModal(false);
    } catch (err) {
      setError('Failed to join session');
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

      if (!res.ok) throw new Error('Failed to complete');

      const data = await res.json();
      setSession(prev => prev ? { ...prev, status: 'completed', selectedPlace: data.selectedPlace } : null);
      setShowCompletedModal(true);
    } catch (err) {
      setError('Failed to complete session');
    } finally {
      setIsCompleting(false);
    }
  };

  // Copy share link
  const handleCopyLink = async () => {
    const url = `${window.location.origin}/session/${sessionId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Oops!</h1>
          <p className="text-gray-400 mb-6">{error}</p>
          <button
            onClick={() => router.push('/')}
            className="btn-primary"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const selectedPlace = places.find(p => p.placeId === selectedPlaceId);

  return (
    <div className="min-h-screen pb-20 lg:pb-0">
      {/* Header */}
      <div className="sticky top-16 z-40 glass-card border-x-0 rounded-none px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="min-w-0">
            <h1 className="font-bold truncate">{session?.name}</h1>
            <p className="text-xs text-gray-400">
              {participants.length} participant{participants.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={handleCopyLink}
            className="btn-secondary py-2 px-3 flex-shrink-0"
          >
            {copied ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span className="hidden sm:inline ml-2">Share</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - Map */}
          <div className="space-y-4">
            <div className="h-[400px] lg:h-[500px] glass-card overflow-hidden">
              <MapContainer
                participants={participants}
                center={center || undefined}
                searchRadius={searchRadius}
                selectedPlace={selectedPlace ? {
                  placeId: selectedPlace.placeId,
                  name: selectedPlace.name,
                  location: selectedPlace.location,
                } : undefined}
              />
            </div>

            {/* Participants List */}
            <div className="glass-card p-4">
              <ParticipantList
                participants={participants}
                currentParticipantId={currentParticipantId || undefined}
                onRemove={handleLeaveSession}
              />
            </div>
          </div>

          {/* Right Column - Places */}
          <div className="space-y-4">
            {participants.length < 2 ? (
              <div className="glass-card p-8 text-center">
                <MapPin className="w-16 h-16 mx-auto mb-4 text-gray-600" />
                <h2 className="text-xl font-semibold mb-2">
                  Waiting for participants
                </h2>
                <p className="text-gray-400 mb-6">
                  Share this session with at least one more person to find meeting places
                </p>
                <button onClick={handleCopyLink} className="btn-primary">
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  Copy Link
                </button>
              </div>
            ) : (
              <>
                {isSearching ? (
                  <div className="glass-card p-8 text-center">
                    <RefreshCw className="w-10 h-10 mx-auto mb-4 text-indigo-400 animate-spin" />
                    <p className="text-gray-400">Finding the best places for everyone...</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-semibold">
                        Suggested Places ({places.length})
                      </h2>
                      {selectedPlaceId && (
                        <button
                          onClick={handleCompleteSession}
                          disabled={isCompleting}
                          className="btn-primary py-2 text-sm"
                        >
                          {isCompleting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Finalizing...
                            </>
                          ) : (
                            'Finalize Selection'
                          )}
                        </button>
                      )}
                    </div>

                    {places.length === 0 ? (
                      <div className="glass-card p-8 text-center">
                        <p className="text-gray-400">
                          No places found. Try adjusting the search criteria.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                        {places.map((place) => (
                          <PlaceCard
                            key={place.placeId}
                            place={place}
                            isSelected={place.placeId === selectedPlaceId}
                            onSelect={() => setSelectedPlaceId(
                              place.placeId === selectedPlaceId ? null : place.placeId
                            )}
                            onViewDetails={() => {
                              window.open(
                                `https://www.google.com/maps/place/?q=place_id:${place.placeId}`,
                                '_blank'
                              );
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Join Modal */}
      <AnimatePresence>
        {showJoinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card p-6 w-full max-w-md"
            >
              <h2 className="text-2xl font-bold mb-2">Join Session</h2>
              <p className="text-gray-400 mb-6">
                Enter your name and location to join "{session?.name}"
              </p>

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-400 mb-2 block">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="Enter your name"
                    className="input"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-400 mb-2 block">
                    Your Location
                  </label>
                  <LocationInput
                    value={joinLocation}
                    onChange={setJoinLocation}
                    onLocationSelect={(loc) => {
                      setJoinLocation(loc.address);
                      setJoinCoords({ lat: loc.lat, lng: loc.lng });
                    }}
                  />
                </div>

                <button
                  onClick={handleJoinSession}
                  disabled={!joinName.trim() || !joinCoords || isJoining}
                  className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isJoining ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Joining...
                    </>
                  ) : (
                    'Join Session'
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Session Completed Modal */}
      <AnimatePresence>
        {showCompletedModal && session?.selectedPlace && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card p-6 w-full max-w-md text-center"
            >
              <button
                onClick={() => setShowCompletedModal(false)}
                className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-green-400" />
              </div>

              <h2 className="text-2xl font-bold mb-2">It&apos;s Decided!</h2>
              <p className="text-gray-400 mb-6">
                Your group is meeting at:
              </p>

              <div className="glass-card p-4 mb-6">
                <h3 className="font-bold text-lg">{session.selectedPlace.name}</h3>
                <p className="text-sm text-gray-400">{session.selectedPlace.address}</p>
                {session.selectedPlace.rating && (
                  <div className="flex items-center justify-center gap-1 mt-2 text-yellow-400">
                    {'★'.repeat(Math.round(session.selectedPlace.rating))}
                    <span className="text-sm text-gray-400 ml-1">
                      {session.selectedPlace.rating}
                    </span>
                  </div>
                )}
              </div>

              <a
                href={session.selectedPlace.googleMapsUrl || `https://www.google.com/maps/place/?q=place_id:${session.selectedPlace.placeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary w-full"
              >
                Open in Google Maps
              </a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
