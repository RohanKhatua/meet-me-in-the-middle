'use client';

/**
 * Place Card
 *
 * One ranked suggestion: what the place is, and how long each person would
 * travel to get there, drawn as bars in their route colour so an unfair
 * option is visible at a glance.
 */

import { Star } from 'lucide-react';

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
  rank: number;
  /** Longest trip (seconds) across all listed places, so bars compare between cards. */
  maxDuration: number;
  /** Route colour for each participant id. */
  colors: Record<string, string>;
  isSelected?: boolean;
  onSelect?: () => void;
  selectLabel?: string;
  selectedLabel?: string;
}

const minutes = (seconds: number) => Math.round(seconds / 60);

export function PlaceCard({
  place,
  rank,
  maxDuration,
  colors,
  isSelected = false,
  onSelect,
  selectLabel = 'Choose this place',
  selectedLabel = 'Chosen',
}: PlaceCardProps) {
  const travelTimes = place.travelTimes ?? [];
  const longest = travelTimes.length ? Math.max(...travelTimes.map(t => t.duration)) : 0;
  const average = travelTimes.length
    ? travelTimes.reduce((sum, t) => sum + t.duration, 0) / travelTimes.length
    : 0;
  const scale = Math.max(maxDuration, longest, 1);
  const mapsUrl = `https://www.google.com/maps/place/?q=place_id:${place.placeId}`;

  return (
    <article
      className={`panel p-4 sm:p-5 transition-colors ${
        isSelected ? 'border-ink shadow-[0_0_0_1.5px_var(--ink)]' : ''
      }`}
    >
      <div className="flex gap-3 sm:gap-4">
        <span
          className="tabular w-7 shrink-0 pt-0.5 text-2xl font-extrabold leading-none text-ink-soft"
          aria-label={`Rank ${rank}`}
        >
          {rank}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-snug">{place.name}</h3>
              <p className="truncate text-sm text-ink-soft">{place.address}</p>
            </div>
            {place.photos?.[0] && (
              // Served by /api/photo, which already sizes and caches it; next/image would add a second optimizer hop.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={place.photos[0].url}
                alt=""
                loading="lazy"
                className="size-16 shrink-0 rounded-lg bg-rule-soft object-cover"
              />
            )}
          </div>

          <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-soft">
            {place.rating !== undefined && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-3.5 fill-[#d99a00] text-[#d99a00]" aria-hidden />
                <span className="tabular font-semibold text-ink">{place.rating.toFixed(1)}</span>
                {place.userRatingsTotal !== undefined && (
                  <span className="tabular">({place.userRatingsTotal.toLocaleString()})</span>
                )}
              </span>
            )}
            {!!place.priceLevel && (
              <span aria-label={`Price level ${place.priceLevel} of 4`}>{'₹'.repeat(place.priceLevel)}</span>
            )}
            {place.isOpen !== undefined && (
              <span className={place.isOpen ? 'font-semibold text-ok' : 'font-semibold text-danger'}>
                {place.isOpen ? 'Open now' : 'Closed now'}
              </span>
            )}
          </p>

          {travelTimes.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm">
                <span className="tabular font-bold">{minutes(average)} min</span> average,{' '}
                <span className="tabular font-bold">{minutes(longest)} min</span> longest
              </p>
              <ul className="mt-2 space-y-1.5">
                {travelTimes.map((tt) => (
                  <li
                    key={tt.participantId}
                    className="grid grid-cols-[minmax(0,6.5rem)_1fr_3.5rem] items-center gap-3 text-sm"
                  >
                    <span className="truncate">{tt.participantName}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-rule-soft">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.max((tt.duration / scale) * 100, 4)}%`,
                          background: colors[tt.participantId] ?? 'var(--ink-soft)',
                        }}
                      />
                    </span>
                    <span className="tabular text-right text-ink-soft">{minutes(tt.duration)} min</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">Travel times aren’t available for this place.</p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {onSelect && (
              <button
                type="button"
                onClick={onSelect}
                aria-pressed={isSelected}
                className={isSelected ? 'btn btn-sm' : 'btn btn-quiet btn-sm'}
              >
                {isSelected ? selectedLabel : selectLabel}
              </button>
            )}
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-quiet btn-sm">
              {/* Short on phones so both actions fit on one line */}
              <span className="hidden sm:inline">Open in Google Maps</span>
              <span className="sm:hidden">Google Maps</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
