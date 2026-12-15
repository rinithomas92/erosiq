'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

/** The ErosIQ ID (ER-XXXXX), styled like a handle: a tap-to-copy chip (architecture: ErosIQ ID). */
export function ErosIdChip({ erosId }: { erosId: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(erosId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the ID stays visible and selectable.
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy your ErosIQ ID, ${erosId.split('').join(' ')}`}
      className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-ctl bg-surface px-4 font-semibold tracking-wide text-fg transition-transform duration-150 ease-out active:scale-[0.97] hover:bg-tint"
    >
      <span className="tabular select-all">{erosId}</span>
      {copied ? <Check aria-hidden className="size-4 animate-pop" strokeWidth={2.5} /> : <Copy aria-hidden className="size-4 text-muted" strokeWidth={2} />}
      <span role="status" aria-live="polite" className={copied ? 'text-[13px]' : 'sr-only'}>
        {copied ? 'Copied' : ''}
      </span>
    </button>
  );
}
