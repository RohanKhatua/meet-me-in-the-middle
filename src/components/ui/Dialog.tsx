'use client';

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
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

const FOCUSABLE =
  'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** True while the Google Places suggestion list is showing, so Escape closes it rather than the dialog. */
function placesListOpen() {
  return Array.from(document.querySelectorAll<HTMLElement>('.pac-container')).some(
    (el) => el.offsetParent !== null && el.querySelector('.pac-item')
  );
}

export function Dialog({ open, title, description, onClose, children }: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  // Callers pass a new onClose on every render. Reading it through a ref keeps
  // the open effect below from re-running (and stealing focus) on each keystroke.
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  const dismissible = !!onClose;

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const opener = document.activeElement as HTMLElement | null;

    // Land on the first form field if there is one, otherwise the first control.
    const first =
      panel?.querySelector<HTMLElement>('input:not([disabled]), select, textarea') ??
      panel?.querySelector<HTMLElement>(`${FOCUSABLE}:not([data-dialog-close])`) ??
      panel?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus({ preventScroll: true });

    // The page behind shouldn't scroll while the dialog is up.
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current && !placesListOpen()) {
        onCloseRef.current();
        return;
      }
      // Keep Tab within the dialog.
      if (e.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (items.length === 0) return;
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstItem) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          firstItem.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      root.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          // Anchored near the top on phones: the on-screen keyboard takes the bottom
          // half, and address suggestions need room to open below the field.
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:p-4"
          onMouseDown={(e) => {
            // A click on the backdrop itself (not the panel) dismisses.
            if (e.target === e.currentTarget) onCloseRef.current?.();
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-2xl border-[1.5px] border-rule-soft bg-surface p-5 shadow-[0_24px_60px_rgb(24_33_58/0.25)] sm:max-w-md sm:p-7"
          >
            {dismissible && (
              <button
                type="button"
                data-dialog-close
                onClick={() => onCloseRef.current?.()}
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
