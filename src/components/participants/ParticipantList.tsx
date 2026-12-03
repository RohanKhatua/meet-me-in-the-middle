'use client';

/**
 * Participant List
 *
 * Who has joined a session, each with the route colour used on the map.
 */

import { RouteSwatch } from '@/components/ui/RouteSwatch';
import { routeColor } from '@/lib/routeColors';

interface Participant {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address?: string | null;
}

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
    <div>
      <h2 className="flex items-baseline justify-between gap-4 text-lg font-bold">
        Who’s coming
        <span className="tabular text-sm font-semibold text-ink-soft">
          {participants.length} {participants.length === 1 ? 'person' : 'people'}
        </span>
      </h2>

      {participants.length === 0 ? (
        <p className="mt-3 text-ink-soft">
          Nobody has joined yet. Send the link to invite people.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-rule-soft">
          {participants.map((participant, index) => {
            const isYou = participant.id === currentParticipantId;
            return (
              <li key={participant.id} className="flex items-center gap-3 py-3">
                <RouteSwatch color={routeColor(index)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {participant.name}
                    {isYou && <span className="ml-2 text-sm font-semibold text-ink-soft">(you)</span>}
                  </p>
                  {participant.address && (
                    <p className="truncate text-sm text-ink-soft">{participant.address}</p>
                  )}
                </div>
                {isYou && onRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove(participant.id)}
                    className="btn btn-quiet btn-sm"
                  >
                    Leave
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {participants.length === 1 && (
        <p className="mt-2 text-sm text-ink-soft">
          Suggestions appear once one more person joins.
        </p>
      )}
    </div>
  );
}
