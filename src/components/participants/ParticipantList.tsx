'use client';

/**
 * Participant List Component
 * 
 * Displays list of participants in a session with their locations
 */

import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, X, Users } from 'lucide-react';

interface Participant {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
}

const AVATAR_COLORS = [
  'from-indigo-500 to-purple-500',
  'from-cyan-500 to-blue-500',
  'from-rose-500 to-pink-500',
  'from-green-500 to-emerald-500',
  'from-amber-500 to-orange-500',
  'from-violet-500 to-purple-500',
];

interface ParticipantListProps {
  participants: Participant[];
  currentParticipantId?: string;
  onRemove?: (id: string) => void;
}

export function ParticipantList({
  participants,
  currentParticipantId,
  onRemove,
}: ParticipantListProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-gray-400">
        <Users className="w-4 h-4" />
        <span>Participants ({participants.length})</span>
      </div>

      {participants.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No participants yet</p>
          <p className="text-sm">Share the link to invite others</p>
        </div>
      ) : (
        <AnimatePresence>
          <div className="space-y-2">
            {participants.map((participant, index) => (
              <motion.div
                key={participant.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: index * 0.05 }}
                className={`
                  flex items-center gap-3 p-3 rounded-xl
                  ${participant.id === currentParticipantId
                    ? 'bg-indigo-500/20 border border-indigo-500/30'
                    : 'bg-white/5 border border-white/10'
                  }
                `}
              >
                {/* Avatar */}
                <div
                  className={`
                    w-10 h-10 rounded-full flex items-center justify-center
                    bg-gradient-to-br ${AVATAR_COLORS[index % AVATAR_COLORS.length]}
                    text-white font-bold text-sm
                  `}
                >
                  {participant.name.charAt(0).toUpperCase()}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    {participant.name}
                    {participant.id === currentParticipantId && (
                      <span className="text-xs text-indigo-400 ml-2">(you)</span>
                    )}
                  </p>
                  {participant.address && (
                    <p className="text-xs text-gray-500 truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {participant.address}
                    </p>
                  )}
                </div>

                {/* Remove button (only for current user) */}
                {participant.id === currentParticipantId && onRemove && (
                  <button
                    onClick={() => onRemove(participant.id)}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-red-400 transition-colors"
                    title="Leave session"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}

      {participants.length >= 2 && (
        <div className="text-xs text-green-400 flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          Ready to find places
        </div>
      )}

      {participants.length === 1 && (
        <div className="text-xs text-amber-400">
          Waiting for more participants to calculate meeting point...
        </div>
      )}
    </div>
  );
}
