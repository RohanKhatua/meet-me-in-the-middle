'use client';

/**
 * Location Input Component
 * 
 * Input with geolocation button and address autocomplete
 */

import { useState, useRef, useEffect } from 'react';
import { MapPin, Locate, Loader2 } from 'lucide-react';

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
}

export function LocationInput({
  value,
  onChange,
  onLocationSelect,
  placeholder = 'Enter your location or use GPS',
  disabled = false,
}: LocationInputProps) {
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  // Initialize Google Places Autocomplete
  useEffect(() => {
    if (!inputRef.current || typeof google === 'undefined') return;

    autocompleteRef.current = new google.maps.places.Autocomplete(inputRef.current, {
      types: ['geocode', 'establishment'],
    });

    autocompleteRef.current.addListener('place_changed', () => {
      const place = autocompleteRef.current?.getPlace();
      if (place?.geometry?.location) {
        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        const address = place.formatted_address || place.name || value;
        
        onChange(address);
        onLocationSelect({ address, lat, lng });
      }
    });

    return () => {
      if (autocompleteRef.current) {
        google.maps.event.clearInstanceListeners(autocompleteRef.current);
      }
    };
  }, [onChange, onLocationSelect, value]);

  const handleGetCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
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
          const data = await response.json();
          
          const address = data.results?.[0]?.formatted_address || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
          
          onChange(address);
          onLocationSelect({ address, lat: latitude, lng: longitude });
        } catch (err) {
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
            setError('Location permission denied. Please enable location access.');
            break;
          case error.POSITION_UNAVAILABLE:
            setError('Location information unavailable.');
            break;
          case error.TIMEOUT:
            setError('Location request timed out.');
            break;
          default:
            setError('An unknown error occurred.');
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
    <div className="space-y-2">
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled || isGettingLocation}
          className="input pr-12"
          style={{ paddingLeft: '2.5rem' }}
        />
        <button
          type="button"
          onClick={handleGetCurrentLocation}
          disabled={disabled || isGettingLocation}
          className={`
            absolute right-2 top-1/2 -translate-y-1/2
            p-2 rounded-lg transition-colors
            ${isGettingLocation 
              ? 'text-indigo-400' 
              : 'text-gray-400 hover:text-white hover:bg-white/10'
            }
            disabled:opacity-50 disabled:cursor-not-allowed
          `}
          title="Use current location"
        >
          {isGettingLocation ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Locate className="w-5 h-5" />
          )}
        </button>
      </div>
      
      {error && (
        <p className="text-xs text-red-400 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
          {error}
        </p>
      )}
    </div>
  );
}
