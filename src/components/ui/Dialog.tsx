'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface DialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  /** Omit to make the dialog impossible to dismiss (e.g. a required join step). */
  onClose?: () => void;
  children: ReactNode;
}

export function Dialog({ open, title, description, onClose, children }: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Move focus into the dialog so keyboard and screen reader users land in it.
    const firstField = panelRef.current?.querySelector<HTMLElement>(
      'input, button, a[href], [tabindex]:not([tabindex="-1"])'
    );
    firstField?.focus();

    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4"
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative w-full sm:max-w-md bg-surface rounded-t-2xl sm:rounded-2xl border-[1.5px] border-rule-soft p-6 sm:p-7 shadow-[0_24px_60px_rgb(24_33_58/0.25)]"
          >
            {onClose && (
              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute top-4 right-4 p-2 rounded-lg text-ink-soft hover:text-ink hover:bg-paper"
              >
                <X className="w-5 h-5" />
              </button>
            )}
            <h2 id={titleId} className="text-2xl font-extrabold tracking-tight pr-8">
              {title}
            </h2>
            {description && <div className="mt-2 text-ink-soft">{description}</div>}
            <div className="mt-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
