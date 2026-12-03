'use client';

/**
 * Google Map Component
 * 
 * Wrapper for Google Maps with user markers, center point, and route overlays
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LatLng } from '@/lib/algorithm';
import { decodePolyline } from '@/lib/google-maps';
import { loadGoogleMaps } from '@/lib/google-maps/loader';
import { routeColor } from '@/lib/routeColors';

interface Participant {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

interface Place {
  placeId: string;
  name: string;
  location: LatLng;
}

interface MapContainerProps {
  participants: Participant[];
  center?: LatLng;
  searchRadius?: number;
  selectedPlace?: Place | null;
  /**
   * Ranked suggestions, drawn as numbered pins. When given, `selectedPlace`
   * highlights one of them instead of adding a separate pin.
   */
  places?: Place[];
  routes?: Array<{
    participantId: string;
    polyline: string;
    color: string;
  }>;
  onPlaceClick?: (placeId: string) => void;
}

const INK = '#18213a';
const SURFACE = '#fbfcf9';

/** Quiet paper-map style matching the site palette, so route colours stand out. */
const MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#e6eae2' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#545e76' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#f3f5f0' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#b9c0b4' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#dfe5da' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#d3ddcc' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#d5dace' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#c2c8bb' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c3d4dc' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6b7d88' }] },
];

const DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 }; // India

/** Info window content built with textContent so user-supplied names can't inject HTML. */
function infoWindowContent(text: string): HTMLElement {
  const el = document.createElement('div');
  el.style.color = INK;
  el.style.padding = '2px 4px';
  el.style.fontWeight = '700';
  el.style.fontFamily = 'inherit';
  el.textContent = text;
  return el;
}

export function MapContainer({
  participants,
  center,
  searchRadius,
  selectedPlace,
  places,
  routes,
  onPlaceClick,
}: MapContainerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const placeMarkersRef = useRef<google.maps.Marker[]>([]);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const centerMarkerRef = useRef<google.maps.Marker | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // Latest values read inside effects without re-running them on every render
  const onPlaceClickRef = useRef(onPlaceClick);
  const selectedPlaceRef = useRef(selectedPlace);
  useLayoutEffect(() => {
    onPlaceClickRef.current = onPlaceClick;
    selectedPlaceRef.current = selectedPlace;
  });

  const selectedPlaceId = selectedPlace?.placeId ?? null;
  // A lone selected place (no suggestion pins) is part of what the map frames.
  const framedPlaceId = places?.length ? null : selectedPlaceId;

  // Load the Maps API and create the map once
  useEffect(() => {
    let cancelled = false;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapRef.current || mapInstanceRef.current) return;
        mapInstanceRef.current = new maps.maps.Map(mapRef.current, {
          center: DEFAULT_CENTER,
          zoom: 5,
          styles: MAP_STYLES,
          disableDefaultUI: false,
          zoomControl: true,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        setIsLoaded(true);
      })
      .catch((error) => {
        console.error('Error initializing Google Maps:', error);
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Remove overlays on unmount
  useEffect(() => {
    return () => {
      markersRef.current.forEach(marker => marker.setMap(null));
      placeMarkersRef.current.forEach(marker => marker.setMap(null));
      polylinesRef.current.forEach(polyline => polyline.setMap(null));
      circleRef.current?.setMap(null);
      centerMarkerRef.current?.setMap(null);
    };
  }, []);

  // Update markers when participants change
  useEffect(() => {
    if (!mapInstanceRef.current || !isLoaded) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Add participant markers
    participants.forEach((participant, index) => {
      const color = routeColor(index);

      const marker = new window.google.maps.Marker({
        position: { lat: participant.latitude, lng: participant.longitude },
        map: mapInstanceRef.current!,
        title: participant.name,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: SURFACE,
          strokeWeight: 3,
        },
        label: {
          text: participant.name.charAt(0).toUpperCase(),
          color: SURFACE,
          fontSize: '12px',
          fontWeight: '800',
        },
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: infoWindowContent(participant.name),
      });

      marker.addListener('click', () => {
        infoWindow.open(mapInstanceRef.current!, marker);
      });

      markersRef.current.push(marker);
    });
  }, [participants, isLoaded]);

  // Suggestion pins: numbered by rank, or a single star for a lone selected place
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isLoaded) return;

    placeMarkersRef.current.forEach(marker => marker.setMap(null));
    placeMarkersRef.current = [];

    const addClick = (marker: google.maps.Marker, placeId: string) => {
      marker.addListener('click', () => onPlaceClickRef.current?.(placeId));
    };

    if (places?.length) {
      places.forEach((place, i) => {
        const selected = place.placeId === selectedPlaceId;
        const marker = new window.google.maps.Marker({
          position: place.location,
          map,
          title: `${i + 1}. ${place.name}`,
          zIndex: selected ? 1000 : 700 - i,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: selected ? 14 : 11,
            fillColor: selected ? INK : SURFACE,
            fillOpacity: 1,
            strokeColor: selected ? SURFACE : INK,
            strokeWeight: selected ? 3 : 2,
          },
          label: {
            text: String(i + 1),
            color: selected ? SURFACE : INK,
            fontSize: selected ? '13px' : '11px',
            fontWeight: '800',
          },
        });
        addClick(marker, place.placeId);
        placeMarkersRef.current.push(marker);

        // Keep the highlighted pin in view without refitting the whole map
        if (selected && !map.getBounds()?.contains(place.location)) {
          map.panTo(place.location);
        }
      });
      return;
    }

    const lone = selectedPlaceRef.current;
    if (lone) {
      const marker = new window.google.maps.Marker({
        position: lone.location,
        map,
        title: lone.name,
        zIndex: 1000,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 13,
          fillColor: INK,
          fillOpacity: 1,
          strokeColor: SURFACE,
          strokeWeight: 3,
        },
        label: { text: '★', color: SURFACE, fontSize: '14px' },
      });
      addClick(marker, lone.placeId);
      placeMarkersRef.current.push(marker);
    }
  }, [places, selectedPlaceId, isLoaded]);

  // Frame everyone's starting point and the suggestions. Selecting a
  // suggestion only highlights its pin, so the map doesn't jump around.
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isLoaded || participants.length === 0) return;

    const bounds = new window.google.maps.LatLngBounds();
    participants.forEach(p => bounds.extend({ lat: p.latitude, lng: p.longitude }));
    places?.forEach(p => bounds.extend(p.location));
    if (framedPlaceId && selectedPlaceRef.current) {
      bounds.extend(selectedPlaceRef.current.location);
    }
    map.fitBounds(bounds, 50);
  }, [participants, places, framedPlaceId, isLoaded]);

  // Update center circle
  useEffect(() => {
    if (!mapInstanceRef.current || !isLoaded) return;

    circleRef.current?.setMap(null);
    centerMarkerRef.current?.setMap(null);

    if (center && searchRadius) {
      // Search area around the fair meeting point
      circleRef.current = new window.google.maps.Circle({
        strokeColor: INK,
        strokeOpacity: 0.35,
        strokeWeight: 1.5,
        fillColor: INK,
        fillOpacity: 0.04,
        clickable: false,
        map: mapInstanceRef.current,
        center: center,
        radius: searchRadius,
      });

      // The meeting point itself, drawn as an interchange like the home page diagram
      centerMarkerRef.current = new window.google.maps.Marker({
        position: center,
        map: mapInstanceRef.current,
        title: 'Fair meeting point',
        zIndex: 500,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: SURFACE,
          fillOpacity: 1,
          strokeColor: INK,
          strokeWeight: 4,
        },
      });
    }
  }, [center, searchRadius, isLoaded]);

  // Update routes
  useEffect(() => {
    if (!mapInstanceRef.current || !isLoaded) return;

    // Clear existing polylines
    polylinesRef.current.forEach(polyline => polyline.setMap(null));
    polylinesRef.current = [];

    // Draw new routes
    if (routes) {
      routes.forEach(route => {
        const path = decodePolyline(route.polyline);
        
        const polyline = new window.google.maps.Polyline({
          path: path.map(p => ({ lat: p.lat, lng: p.lng })),
          geodesic: true,
          strokeColor: route.color,
          strokeOpacity: 0.8,
          strokeWeight: 4,
          map: mapInstanceRef.current!,
        });

        polylinesRef.current.push(polyline);
      });
    }
  }, [routes, isLoaded]);

  return (
    <div className="relative h-full min-h-[300px] w-full overflow-hidden rounded-xl bg-paper">
      <div ref={mapRef} className="w-full h-full" />
      
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-paper">
          {loadError ? (
            <p className="px-6 text-center text-sm text-danger">
              The map didn’t load. Refresh the page to try again.
            </p>
          ) : (
            <p className="text-sm text-ink-soft">Loading map…</p>
          )}
        </div>
      )}

      {isLoaded && (center || !!places?.length) && (
        <ul className="pointer-events-none absolute top-3 left-3 space-y-1 rounded-md bg-surface/95 px-2.5 py-1.5 text-xs font-semibold shadow-sm">
          {center && (
            <li className="flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                <circle cx="7" cy="7" r="5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
              </svg>
              Fair meeting point
            </li>
          )}
          {!!places?.length && (
            <li className="flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                <circle cx="7" cy="7" r="6" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.5" />
                <text x="7" y="10" textAnchor="middle" fontSize="8" fontWeight="800" fill="var(--ink)">1</text>
              </svg>
              Suggested places, by rank
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
