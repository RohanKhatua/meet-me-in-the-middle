'use client';

/**
 * Create New Session Page
 *
 * Three steps: name the meetup, choose place types, share the link.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { PlaceTypeSelector } from '@/components/places';
import { CopyLinkField } from '@/components/ui/CopyLinkField';
import type { PlaceType } from '@/lib/google-maps';

const STEPS = ['Name', 'Places', 'Share'];

/** Progress drawn as a short route: stops you have passed are filled. */
function StepLine({ current }: { current: number }) {
  return (
    <ol className="mb-10 flex items-start" aria-label="Progress">
      {STEPS.map((label, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li
            key={label}
            className="relative flex flex-1 flex-col items-start last:flex-none"
            aria-current={active ? 'step' : undefined}
          >
            <div className="flex w-full items-center">
              <span
                aria-hidden
                className={`size-4 shrink-0 rounded-full border-[3px] border-ink ${
                  done || active ? 'bg-ink' : 'bg-surface'
                }`}
              />
              {step < STEPS.length && (
                <span aria-hidden className={`h-1 flex-1 ${done ? 'bg-ink' : 'bg-rule'}`} />
              )}
            </div>
            <span
              className={`mt-2 text-sm ${active ? 'font-bold text-ink' : 'font-semibold text-ink-soft'}`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function NewSessionPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [sessionName, setSessionName] = useState('');
  const [placeTypes, setPlaceTypes] = useState<PlaceType[]>(['restaurant']);
  const [isCreating, setIsCreating] = useState(false);
  const [sessionUrl, setSessionUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCreateSession = async () => {
    setIsCreating(true);
    setError(null);

    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: sessionName.trim(), placeTypes }),
      });

      if (!response.ok) {
        throw new Error('Failed to create session');
      }

      const data = (await response.json()) as { shareUrl: string };
      setSessionUrl(data.shareUrl);
      setStep(3);
    } catch {
      setError('The session wasn’t created. Check your connection and try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const openSession = () => {
    const sessionId = sessionUrl.split('/').pop();
    router.push(`/session/${sessionId}`);
  };

  return (
    <div className="mx-auto max-w-xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <StepLine current={step} />

      {step === 1 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (sessionName.trim()) setStep(2);
          }}
        >
          <h1 className="heading">Start a session</h1>
          <p className="mt-2 text-ink-soft">
            Give it a name so people know what the link is for.
          </p>

          <label htmlFor="session-name" className="label mt-8">
            What’s the occasion?
          </label>
          <input
            id="session-name"
            type="text"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            placeholder="Friday dinner"
            maxLength={100}
            className="field"
            autoFocus
          />

          <button type="submit" disabled={!sessionName.trim()} className="btn mt-6 w-full sm:w-auto">
            Continue
          </button>
        </form>
      )}

      {step === 2 && (
        <div>
          <h1 className="heading">What kind of place?</h1>
          <p className="mt-2 text-ink-soft">
            Pick up to three. Suggestions will include all of them.
          </p>

          <div className="mt-8">
            <PlaceTypeSelector
              selectedTypes={placeTypes}
              onChange={setPlaceTypes}
              maxSelections={3}
              label="Place types"
            />
          </div>

          {error && (
            <p role="alert" className="notice-error mt-6">
              {error}
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => setStep(1)} className="btn btn-quiet">
              Back
            </button>
            <button
              type="button"
              onClick={handleCreateSession}
              disabled={isCreating || placeTypes.length === 0}
              className="btn"
            >
              {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
              {isCreating ? 'Creating session…' : 'Create session'}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div>
          <h1 className="heading">Your session is ready</h1>
          <p className="mt-2 text-ink-soft">
            Send this link to everyone who’s coming. It works for 24 hours.
          </p>

          <label htmlFor="session-link" className="label mt-8">
            Invite link
          </label>
          <CopyLinkField id="session-link" url={sessionUrl} />

          <div className="mt-8 border-t border-rule-soft pt-6">
            <p className="text-ink-soft">Coming too? Add your own starting point.</p>
            <button type="button" onClick={openSession} className="btn mt-3">
              Open session
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
