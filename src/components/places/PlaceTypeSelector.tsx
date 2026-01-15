'use client';

/**
 * Place Type Selector
 * 
 * Grid of place type buttons for users to select what kind of places they want
 */

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { PLACE_TYPES, type PlaceType } from '@/lib/google-maps';

interface PlaceTypeSelectorProps {
  selectedTypes: PlaceType[];
  onChange: (types: PlaceType[]) => void;
  maxSelections?: number;
}

export function PlaceTypeSelector({
  selectedTypes,
  onChange,
  maxSelections = 3,
}: PlaceTypeSelectorProps) {
  const placeTypeOptions = Object.entries(PLACE_TYPES);

  const toggleType = (type: PlaceType) => {
    if (selectedTypes.includes(type)) {
      onChange(selectedTypes.filter(t => t !== type));
    } else if (selectedTypes.length < maxSelections) {
      onChange([...selectedTypes, type]);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-400">
          What are you looking for?
        </label>
        <span className="text-xs text-gray-500">
          {selectedTypes.length}/{maxSelections} selected
        </span>
      </div>
      
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
        {placeTypeOptions.map(([type, { label, icon }]) => {
          const isSelected = selectedTypes.includes(type as PlaceType);
          const isDisabled = !isSelected && selectedTypes.length >= maxSelections;
          
          return (
            <motion.button
              key={type}
              onClick={() => toggleType(type as PlaceType)}
              disabled={isDisabled}
              whileHover={{ scale: isDisabled ? 1 : 1.02 }}
              whileTap={{ scale: isDisabled ? 1 : 0.98 }}
              className={`
                p-3 rounded-xl text-center transition-all
                ${isSelected
                  ? 'bg-gradient-to-br from-indigo-500/30 to-cyan-500/30 border-indigo-500'
                  : 'bg-white/5 border-white/10 hover:border-white/20'
                }
                ${isDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
                border
              `}
            >
              <span className="text-xl block mb-1">{icon}</span>
              <span className="text-xs font-medium truncate block">{label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
