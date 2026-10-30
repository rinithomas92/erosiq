'use client';

import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MessageBottle } from '@/components/art/line-art';

/**
 * The friendly waiting state after you've confirmed: nothing to do but wait, with an in-app way to nudge your
 * partner (copy a message or share it with the phone's own share sheet; no email or SMS service involved).
 */
export function ReminderCard({ name, joined }: { name: string; joined: string | null }) {
  const [copied, setCopied] = useState(false);
  const message = () => `Hi! I've finished my part on ErosIQ. Whenever you're ready, your part is waiting: ${window.location.origin}/home`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }
  async function share() {
    try {
      await navigator.share({ title: 'ErosIQ', text: message() });
    } catch {
      // The share sheet was closed; nothing to do.
    }
  }

  return (
    <section aria-labelledby="wait-h" className="flex flex-col items-start gap-4 rounded-card border border-line bg-surface p-6 sm:p-7">
      <MessageBottle title="A message in a bottle" size={200} className="self-center" />
      <h2 id="wait-h" className="font-display text-h2 heading-weight">
        Waiting for {name}
        {joined && <span className="text-base font-normal text-muted"> · joined {joined}</span>}
      </h2>
      <p className="max-w-prose text-muted">
        Your answers are confirmed and frozen for this connection. As soon as {name} finishes and confirms, your Compatibility Map is made automatically and we’ll tell you.
        You never see how far along they are.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? 'Copied' : 'Send a reminder'}
        </Button>
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <Button variant="secondary" size="sm" onClick={share}>
            <Share2 aria-hidden />
            Share it
          </Button>
        )}
      </div>
      <p role="status" aria-live="polite" className="text-small text-muted">
        {copied ? 'Reminder copied. Paste it into any chat.' : 'The reminder is only a friendly message with a link to ErosIQ.'}
      </p>
    </section>
  );
}
