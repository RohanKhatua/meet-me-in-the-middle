'use client';

/**
 * Place Type Selector
 *
 * Toggle chips for the kinds of place to search for.
 */

import { useId } from 'react';
import { PLACE_TYPES, type PlaceType } from '@/lib/google-maps';

interface PlaceTypeSelectorProps {
  selectedTypes: PlaceType[];
  onChange: (types: PlaceType[]) => void;
  maxSelections?: number;
  label?: string;
}

export function PlaceTypeSelector({
  selectedTypes,
  onChange,
  maxSelections = 3,
  label = 'What are you looking for?',
}: PlaceTypeSelectorProps) {
  const labelId = useId();
  const atLimit = selectedTypes.length >= maxSelections;

  const toggleType = (type: PlaceType) => {
    if (selectedTypes.includes(type)) {
      onChange(selectedTypes.filter(t => t !== type));
    } else if (!atLimit) {
      onChange([...selectedTypes, type]);
    }
  };

  return (
    <div role="group" aria-labelledby={labelId}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <span id={labelId} className="label mb-0">
          {label}
        </span>
        <span className="tabular text-sm text-ink-soft" aria-live="polite">
          {selectedTypes.length} of {maxSelections} chosen
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(PLACE_TYPES) as PlaceType[]).map((type) => {
          const isSelected = selectedTypes.includes(type);
          return (
            <button
              key={type}
              type="button"
              aria-pressed={isSelected}
              disabled={!isSelected && atLimit}
              onClick={() => toggleType(type)}
              className="chip"
            >
              {PLACE_TYPES[type].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
