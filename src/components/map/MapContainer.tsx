'use client';

/**
 * Google Map Component
 * 
 * Wrapper for Google Maps with user markers, center point, and route overlays
 */

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import type { LatLng } from '@/lib/algorithm';
import { decodePolyline } from '@/lib/google-maps';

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
  routes?: Array<{
    participantId: string;
    polyline: string;
    color: string;
  }>;
  onPlaceClick?: (placeId: string) => void;
}

const PARTICIPANT_COLORS = [
  '#6366f1', // indigo
  '#22d3ee', // cyan
  '#f43f5e', // rose
  '#22c55e', // green
  '#f59e0b', // amber
  '#a855f7', // purple
  '#ec4899', // pink
  '#14b8a6', // teal
];

// Declare google as a global
declare global {
  interface Window {
    google: typeof google;
    initMap: () => void;
  }
}

export function MapContainer({
  participants,
  center,
  searchRadius,
  selectedPlace,
  routes,
  onPlaceClick,
}: MapContainerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const circleRef = useRef<google.maps.Circle | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  // Initialize map when script loads
  useEffect(() => {
    if (!scriptLoaded || !mapRef.current || mapInstanceRef.current) return;

    try {
      mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
        center: center || { lat: 20.5937, lng: 78.9629 }, // Default to India center
        zoom: 5,
        styles: [
          { elementType: 'geometry', stylers: [{ color: '#1a1a2e' }] },
          { elementType: 'labels.text.stroke', stylers: [{ color: '#1a1a2e' }] },
          { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
          { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a2a4a' }] },
          { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#212a37' }] },
          { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9ca5b3' }] },
          { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e1626' }] },
          { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#515c6d' }] },
          { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
        ],
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
      setIsLoaded(true);
    } catch (error) {
      console.error('Error initializing Google Maps:', error);
    }

    return () => {
      markersRef.current.forEach(marker => marker.setMap(null));
      markersRef.current = [];
    };
  }, [scriptLoaded, center]);

  // Update markers when participants change
  useEffect(() => {
    if (!mapInstanceRef.current || !isLoaded) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Add participant markers
    participants.forEach((participant, index) => {
      const color = PARTICIPANT_COLORS[index % PARTICIPANT_COLORS.length];
      
      const marker = new window.google.maps.Marker({
        position: { lat: participant.latitude, lng: participant.longitude },
        map: mapInstanceRef.current!,
        title: participant.name,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2,
        },
        label: {
          text: participant.name.charAt(0).toUpperCase(),
          color: '#ffffff',
          fontSize: '12px',
          fontWeight: 'bold',
        },
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="color: #000; padding: 4px;"><strong>${participant.name}</strong></div>`,
      });

      marker.addListener('click', () => {
        infoWindow.open(mapInstanceRef.current!, marker);
      });

      markersRef.current.push(marker);
    });

    // Add selected place marker
    if (selectedPlace) {
      const placeMarker = new window.google.maps.Marker({
        position: selectedPlace.location,
        map: mapInstanceRef.current!,
        title: selectedPlace.name,
        icon: {
          url: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
        },
      });

      placeMarker.addListener('click', () => {
        if (onPlaceClick) {
          onPlaceClick(selectedPlace.placeId);
        }
      });

      markersRef.current.push(placeMarker);
    }

    // Fit bounds to show all markers
    if (participants.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      participants.forEach(p => {
        bounds.extend({ lat: p.latitude, lng: p.longitude });
      });
      if (selectedPlace) {
        bounds.extend(selectedPlace.location);
      }
      mapInstanceRef.current?.fitBounds(bounds, 50);
    }
  }, [participants, selectedPlace, isLoaded, onPlaceClick]);

  // Update center circle
  useEffect(() => {
    if (!mapInstanceRef.current || !isLoaded) return;

    // Clear existing circle
    if (circleRef.current) {
      circleRef.current.setMap(null);
    }

    // Draw search radius circle
    if (center && searchRadius) {
      circleRef.current = new window.google.maps.Circle({
        strokeColor: '#6366f1',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#6366f1',
        fillOpacity: 0.1,
        map: mapInstanceRef.current,
        center: center,
        radius: searchRadius,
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

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  return (
    <div className="relative w-full h-full min-h-[300px] rounded-xl">
      <Script
        src={`https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`}
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
      />
      
      <div ref={mapRef} className="w-full h-full" />
      
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-sm text-gray-400">Loading map...</p>
          </div>
        </div>
      )}
      
      {/* Legend */}
      {participants.length > 0 && isLoaded && (
        <div className="absolute top-4 left-4 z-10 glass-card p-3 max-w-[180px] max-h-[150px] overflow-y-auto">
          <p className="text-xs font-semibold text-gray-400 mb-2">Locations</p>
          <div className="space-y-1">
            {participants.map((p, i) => (
              <div key={p.id} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: PARTICIPANT_COLORS[i % PARTICIPANT_COLORS.length] }}
                />
                <span className="text-xs truncate">{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
