'use client';

/**
 * Place Card Component
 * 
 * Displays a single place with photo, rating, and travel times
 */

import { motion } from 'framer-motion';
import { Star, Clock, ExternalLink } from 'lucide-react';

interface TravelTime {
  participantId: string;
  participantName?: string;
  duration: number;
  distance: number;
  durationText: string;
  distanceText: string;
}

interface PlaceData {
  placeId: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  rating?: number;
  userRatingsTotal?: number;
  priceLevel?: number;
  isOpen?: boolean;
  photos?: Array<{ url: string }>;
  travelTimes?: TravelTime[];
}

interface PlaceCardProps {
  place: PlaceData;
  onSelect?: () => void;
  onViewDetails?: () => void;
  isSelected?: boolean;
}

export function PlaceCard({
  place,
  onSelect,
  onViewDetails,
  isSelected = false,
}: PlaceCardProps) {
  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    return (
      <div className="flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            className={`w-3 h-3 ${
              i < fullStars
                ? 'fill-yellow-400 text-yellow-400'
                : i === fullStars && hasHalfStar
                ? 'fill-yellow-400/50 text-yellow-400'
                : 'text-gray-600'
            }`}
          />
        ))}
        <span className="text-sm text-gray-400 ml-1">
          {rating.toFixed(1)}
        </span>
        {place.userRatingsTotal && (
          <span className="text-xs text-gray-500">
            ({place.userRatingsTotal.toLocaleString()})
          </span>
        )}
      </div>
    );
  };

  const getPriceLevel = (level?: number) => {
    if (!level) return null;
    return '₹'.repeat(level);
  };

  // Calculate average travel time
  const avgDuration = place.travelTimes?.length
    ? Math.round(
        place.travelTimes.reduce((sum, t) => sum + t.duration, 0) /
          place.travelTimes.length /
          60
      )
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`
        place-card group
        ${isSelected ? 'border-indigo-500 bg-indigo-500/10' : ''}
      `}
      onClick={onSelect}
    >
      <div className="flex gap-4">
        {/* Photo */}
        {place.photos?.[0] && (
          <div className="w-24 h-24 rounded-lg overflow-hidden flex-shrink-0 bg-gray-800">
            <img
              src={place.photos[0].url}
              alt={place.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
        )}

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold truncate">{place.name}</h3>
            {place.isOpen !== undefined && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                  place.isOpen
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-red-500/20 text-red-400'
                }`}
              >
                {place.isOpen ? 'Open' : 'Closed'}
              </span>
            )}
          </div>

          <p className="text-sm text-gray-400 truncate mt-1">{place.address}</p>

          <div className="flex items-center gap-3 mt-2">
            {place.rating && renderStars(place.rating)}
            {place.priceLevel && (
              <span className="text-sm text-gray-400">
                {getPriceLevel(place.priceLevel)}
              </span>
            )}
          </div>

          {/* Travel Times Summary */}
          {avgDuration && (
            <div className="flex items-center gap-4 mt-3 text-sm">
              <div className="flex items-center gap-1 text-cyan-400">
                <Clock className="w-4 h-4" />
                <span>~{avgDuration} min avg</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Travel Times Detail */}
      {place.travelTimes && place.travelTimes.length > 0 && (
        <div className="mt-4 pt-3 border-t border-white/10">
          <p className="text-xs text-gray-500 mb-2">Travel times:</p>
          <div className="grid grid-cols-2 gap-2">
            {place.travelTimes.map((tt) => (
              <div
                key={tt.participantId}
                className="flex items-center gap-2 text-xs"
              >
                <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-400 flex items-center justify-center text-white text-[10px] font-bold">
                  {tt.participantName?.charAt(0) || '?'}
                </div>
                <span className="text-gray-400 truncate">
                  {tt.participantName}
                </span>
                <span className="text-white ml-auto">{tt.durationText}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.();
          }}
          className={`flex-1 btn-primary text-sm py-2 ${
            isSelected ? 'bg-green-500' : ''
          }`}
        >
          {isSelected ? 'Selected' : 'Select This Place'}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails?.();
          }}
          className="btn-secondary py-2 px-3"
        >
          <ExternalLink className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}
