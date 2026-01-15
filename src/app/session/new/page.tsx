'use client';

/**
 * Create New Session Page
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Copy, Check, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { PlaceTypeSelector } from '@/components/places';
import type { PlaceType } from '@/lib/google-maps';

export default function NewSessionPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [sessionName, setSessionName] = useState('');
  const [placeTypes, setPlaceTypes] = useState<PlaceType[]>(['restaurant']);
  const [isCreating, setIsCreating] = useState(false);
  const [sessionUrl, setSessionUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateSession = async () => {
    if (!sessionName.trim()) {
      setError('Please enter a session name');
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: sessionName.trim(),
          placeTypes,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create session');
      }

      const data = await response.json();
      setSessionUrl(data.shareUrl);
      setStep(3);
    } catch (err) {
      setError('Failed to create session. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sessionUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback for older browsers
      const input = document.createElement('input');
      input.value = sessionUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleJoinSession = () => {
    const sessionId = sessionUrl.split('/').pop();
    router.push(`/session/${sessionId}`);
  };

  return (
    <div className="min-h-screen py-12">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        {/* Progress indicator */}
        <div className="flex items-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`
                h-1 flex-1 rounded-full transition-all
                ${s <= step ? 'bg-gradient-to-r from-indigo-500 to-cyan-500' : 'bg-white/10'}
              `}
            />
          ))}
        </div>

        {/* Step 1: Session Name */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            <div>
              <h1 className="text-3xl font-bold mb-2">Create a New Session</h1>
              <p className="text-gray-400">
                Give your meetup a name so your friends know what it&apos;s for
              </p>
            </div>

            <div className="glass-card p-6 space-y-4">
              <label className="block">
                <span className="text-sm font-medium text-gray-400 mb-2 block">
                  Session Name
                </span>
                <input
                  type="text"
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                  placeholder="e.g., Friday Dinner, Team Offsite, Birthday Party"
                  className="input"
                  autoFocus
                />
              </label>
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={!sessionName.trim()}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* Step 2: Place Types */}
        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            <div>
              <h1 className="text-3xl font-bold mb-2">Choose Place Types</h1>
              <p className="text-gray-400">
                What kind of places are you looking for?
              </p>
            </div>

            <div className="glass-card p-6">
              <PlaceTypeSelector
                selectedTypes={placeTypes}
                onChange={setPlaceTypes}
                maxSelections={3}
              />
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400">
                {error}
              </div>
            )}

            <div className="flex gap-4">
              <button
                onClick={() => setStep(1)}
                className="btn-secondary flex-1"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                onClick={handleCreateSession}
                disabled={isCreating || placeTypes.length === 0}
                className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    Create Session
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Share */}
        {step === 3 && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            <div className="text-center">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 flex items-center justify-center mx-auto mb-6">
                <Check className="w-10 h-10 text-green-400" />
              </div>
              <h1 className="text-3xl font-bold mb-2">Session Created!</h1>
              <p className="text-gray-400">
                Share this link with your group to get started
              </p>
            </div>

            <div className="glass-card p-6 space-y-4">
              <label className="block">
                <span className="text-sm font-medium text-gray-400 mb-2 block">
                  Session Link
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sessionUrl}
                    readOnly
                    className="input flex-1"
                  />
                  <button
                    onClick={handleCopy}
                    className={`btn-secondary px-4 ${copied ? 'text-green-400 border-green-500/30' : ''}`}
                  >
                    {copied ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <Copy className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </label>
              
              <p className="text-xs text-gray-500 text-center">
                This link will expire in 24 hours
              </p>
            </div>

            <button
              onClick={handleJoinSession}
              className="btn-primary w-full"
            >
              Join Session
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
