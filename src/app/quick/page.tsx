'use client';

/**
 * Quick Mode Page
 * 
 * Allows a single user to enter multiple locations directly
 * and find meeting places without creating a collaborative session.
 */

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, 
  Plus, 
  X, 
  Search, 
  Loader2, 
  MapPin,
  Users,
  Sparkles
} from 'lucide-react';
import { MapContainer } from '@/components/map';
import { PlaceCard, PlaceTypeSelector } from '@/components/places';
import { LocationInput } from '@/components/participants';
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

export default function QuickModePage() {
  // Location entries state
  const [locations, setLocations] = useState<LocationEntry[]>([
    { id: '1', address: '', coords: null },
    { id: '2', address: '', coords: null },
  ]);
  
  // Place type selection
  const [selectedTypes, setSelectedTypes] = useState<PlaceType[]>(['restaurant']);
  
  // Results state
  const [places, setPlaces] = useState<PlaceWithTravel[]>([]);
  const [center, setCenter] = useState<LatLng | null>(null);
  const [searchRadius, setSearchRadius] = useState(0);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  
  // UI state
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add a new location entry
  const addLocation = () => {
    const newId = String(Date.now());
    setLocations(prev => [...prev, { id: newId, address: '', coords: null }]);
  };

  // Remove a location entry
  const removeLocation = (id: string) => {
    if (locations.length <= 2) return; // Keep at least 2
    setLocations(prev => prev.filter(loc => loc.id !== id));
  };

  // Update location entry
  const updateLocation = useCallback((id: string, address: string, coords: { lat: number; lng: number } | null) => {
    setLocations(prev => prev.map(loc => 
      loc.id === id ? { ...loc, address, coords } : loc
    ));
  }, []);

  // Toggle place type selection
  const togglePlaceType = (type: PlaceType) => {
    setSelectedTypes(prev => {
      if (prev.includes(type)) {
        if (prev.length === 1) return prev; // Keep at least one
        return prev.filter(t => t !== type);
      }
      return [...prev, type];
    });
  };

  // Search for places
  const handleSearch = async () => {
    // Validate that we have at least 2 locations with coordinates
    const validLocations = locations.filter(loc => loc.coords !== null);
    if (validLocations.length < 2) {
      setError('Please enter at least 2 locations');
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const res = await fetch('/api/quick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locations: validLocations.map(loc => ({
            lat: loc.coords!.lat,
            lng: loc.coords!.lng,
            address: loc.address,
          })),
          placeTypes: selectedTypes,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to search');
      }

      const data = await res.json();
      setPlaces(data.places || []);
      setCenter(data.center);
      setSearchRadius(data.searchRadius);
      setHasSearched(true);
    } catch (err) {
      setError('Failed to find places. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  // Create participants from locations for map display
  const participants = locations
    .filter(loc => loc.coords !== null)
    .map((loc, index) => ({
      id: loc.id,
      name: loc.address || `Location ${index + 1}`,
      latitude: loc.coords!.lat,
      longitude: loc.coords!.lng,
    }));

  const selectedPlace = places.find(p => p.placeId === selectedPlaceId);
  const validLocationCount = locations.filter(loc => loc.coords !== null).length;

  return (
    <div className="min-h-screen pb-10">
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 py-6">
        <Link href="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">Quick Mode</h1>
        </div>
        <p className="text-gray-400">
          Enter your group's locations and find the perfect meeting spot instantly
        </p>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4">
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - Input Form */}
          <div className="space-y-6">
            {/* Location Inputs */}
            <div className="glass-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-400" />
                  Locations ({validLocationCount})
                </h2>
                <button
                  onClick={addLocation}
                  className="btn-secondary py-1.5 px-3 text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>

              <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {locations.map((loc, index) => (
                    <motion.div
                      key={loc.id}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex items-center gap-2"
                    >
                      <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs font-medium text-indigo-400">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <LocationInput
                          value={loc.address}
                          onChange={(val) => updateLocation(loc.id, val, loc.coords)}
                          onLocationSelect={(data) => updateLocation(loc.id, data.address, { lat: data.lat, lng: data.lng })}
                          placeholder={`Location ${index + 1}`}
                        />
                      </div>
                      {locations.length > 2 && (
                        <button
                          onClick={() => removeLocation(loc.id)}
                          className="p-2 hover:bg-white/10 rounded-lg transition-colors text-gray-400 hover:text-red-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* Place Type Selector */}
            <div className="glass-card p-5">
              <h2 className="font-semibold mb-4 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                What are you looking for?
              </h2>
              <PlaceTypeSelector
                selectedTypes={selectedTypes}
                onChange={setSelectedTypes}
              />
            </div>

            {/* Search Button */}
            <button
              onClick={handleSearch}
              disabled={validLocationCount < 2 || isSearching}
              className="btn-primary w-full py-4 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Finding places...
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  Find Meeting Places
                </>
              )}
            </button>

            {error && (
              <div className="glass-card p-4 border border-red-500/30 bg-red-500/10 text-red-400 text-sm">
                {error}
              </div>
            )}
          </div>

          {/* Right Column - Map & Results */}
          <div className="space-y-4">
            {/* Map */}
            <div className="h-[300px] lg:h-[350px] glass-card overflow-hidden">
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

            {/* Results */}
            {hasSearched && (
              <div className="space-y-3">
                <h2 className="font-semibold">
                  Suggested Places ({places.length})
                </h2>
                
                {places.length === 0 ? (
                  <div className="glass-card p-6 text-center text-gray-400">
                    No places found. Try different place types or locations.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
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

            {!hasSearched && (
              <div className="glass-card p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center mx-auto mb-4">
                  <MapPin className="w-8 h-8 text-indigo-400" />
                </div>
                <h3 className="font-semibold mb-2">Enter Your Locations</h3>
                <p className="text-sm text-gray-400">
                  Add at least 2 locations, select what you're looking for, and we'll find the perfect middle ground.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
