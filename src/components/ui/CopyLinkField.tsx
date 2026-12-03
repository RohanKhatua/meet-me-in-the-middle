'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Read-only link with a copy button; used wherever a session invite is shared.
 */
export function CopyLinkField({ url, id }: { url: string; id?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for browsers without the async clipboard API
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex gap-2">
      <input
        id={id}
        type="text"
        value={url}
        readOnly
        onFocus={(e) => e.currentTarget.select()}
        className="field min-w-0 flex-1 text-[0.9375rem]"
      />
      <button type="button" onClick={copy} className="btn shrink-0" aria-live="polite">
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}
