'use client';

/**
 * Location Input Component
 * 
 * Input with geolocation button and address autocomplete
 */

import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { MapPin, Locate, Loader2 } from 'lucide-react';
import { loadGoogleMaps } from '@/lib/google-maps/loader';

interface LocationInputProps {
  value: string;
  onChange: (value: string) => void;
  onLocationSelect: (location: {
    address: string;
    lat: number;
    lng: number;
  }) => void;
  placeholder?: string;
  disabled?: boolean;
  /** id for the text input, so a <label htmlFor> can name it */
  id?: string;
}

export function LocationInput({
  value,
  onChange,
  onLocationSelect,
  placeholder = 'Type an address',
  disabled = false,
  id,
}: LocationInputProps) {
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Latest callbacks, so the autocomplete is created once rather than on every keystroke.
  const callbacksRef = useRef({ onChange, onLocationSelect });
  useLayoutEffect(() => {
    callbacksRef.current = { onChange, onLocationSelect };
  });

  // Initialize Google Places Autocomplete once the Maps API is available
  useEffect(() => {
    let cancelled = false;
    let autocomplete: google.maps.places.Autocomplete | null = null;

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !inputRef.current) return;

        autocomplete = new maps.maps.places.Autocomplete(inputRef.current, {
          types: ['geocode', 'establishment'],
          fields: ['formatted_address', 'geometry', 'name'],
        });

        autocomplete.addListener('place_changed', () => {
          const place = autocomplete?.getPlace();
          if (place?.geometry?.location) {
            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            const address = place.formatted_address || place.name || inputRef.current?.value || '';

            callbacksRef.current.onChange(address);
            callbacksRef.current.onLocationSelect({ address, lat, lng });
          }
        });
      })
      .catch(() => {
        // Address search unavailable; GPS location still works.
      });

    return () => {
      cancelled = true;
      if (autocomplete) {
        google.maps.event.clearInstanceListeners(autocomplete);
      }
    };
  }, []);

  const handleGetCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setError('This browser can’t share your location. Type an address instead.');
      return;
    }

    setIsGettingLocation(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        try {
          // Reverse geocode to get address
          const response = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}`
          );
          const data = (await response.json()) as {
            results?: Array<{ formatted_address?: string }>;
          };
          
          const address = data.results?.[0]?.formatted_address || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
          
          onChange(address);
          onLocationSelect({ address, lat: latitude, lng: longitude });
        } catch {
          // Still use coordinates even if reverse geocoding fails
          const address = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
          onChange(address);
          onLocationSelect({ address, lat: latitude, lng: longitude });
        }
        
        setIsGettingLocation(false);
      },
      (error) => {
        setIsGettingLocation(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setError('Location access is blocked. Allow it in your browser settings, or type an address.');
            break;
          case error.POSITION_UNAVAILABLE:
            setError('Your location isn’t available right now. Type an address instead.');
            break;
          case error.TIMEOUT:
            setError('Finding your location took too long. Try again or type an address.');
            break;
          default:
            setError('Couldn’t get your location. Type an address instead.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  return (
    <div>
      <div className="relative">
        <MapPin aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled || isGettingLocation}
          autoComplete="off"
          className="field pl-10 pr-12"
        />
        <button
          type="button"
          onClick={handleGetCurrentLocation}
          disabled={disabled || isGettingLocation}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-ink-soft hover:bg-paper hover:text-ink disabled:opacity-50"
          aria-label="Use my current location"
          title="Use my current location"
        >
          {isGettingLocation ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Locate className="h-5 w-5" />
          )}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
