'use client';

import { Dialog } from 'radix-ui';
import { Check, Copy, MessageCircle, QrCode, Share2, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState, type ReactNode } from 'react';
import { INVITE_EXPIRY_DAYS } from '@erosiq/content';
import { ThemeMoment } from '@/components/theme/theme-slots';
import { Button } from '@/components/ui/button';

// Invite dialog pieces (Branding: "Invite dialog", wireframe 18): WhatsApp-first via the native share
// sheet, plus copy link and QR. Escape and a close button; focus stays inside (Radix Dialog). Says in one
// sentence who sees what. The create flow is in invite-entry.tsx.

/** The link with copy, share sheet, WhatsApp and QR. */
export function InviteLinkPanel({ inviteUrl }: { inviteUrl: string }) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const message = `I'm trying ErosIQ, a private way for two people to see where they line up. Your answers stay yours. Want to do it with me? ${inviteUrl}`;

  async function share() {
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title: 'ErosIQ invitation', text: message });
        return;
      } catch {
        // User closed the share sheet; nothing to do.
        return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the link stays visible to copy by hand.
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <ThemeMoment name="invite-sent" className="self-center" />
      <div className="flex items-center gap-2 rounded-control border border-ctl bg-page py-1 pr-1 pl-4">
        <span className="min-w-0 flex-1 truncate font-mono text-label" title={inviteUrl}>
          {inviteUrl}
        </span>
        <Button variant="secondary" size="sm" onClick={copy} aria-label="Copy invite link">
          {copied ? <Check aria-hidden className="animate-pop" /> : <Copy aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {copied ? 'Link copied' : ''}
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button onClick={share} className="flex-1">
          <Share2 aria-hidden />
          Share invite
        </Button>
        <Button variant="secondary" asChild className="flex-1">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            WhatsApp
          </a>
        </Button>
      </div>

      <div className="flex flex-col items-center gap-4 border-t border-line pt-5">
        <Button variant="quiet" size="sm" onClick={() => setShowQr((v) => !v)} aria-expanded={showQr}>
          <QrCode aria-hidden />
          {showQr ? 'Hide QR code' : 'Show a QR code instead'}
        </Button>
        {showQr && (
          <div data-theme="sweetheart" className="card-solid animate-fade-in rounded-panel border border-line bg-surface p-4">
            <QRCodeSVG value={inviteUrl} size={176} bgColor="#FFFDFB" fgColor="#48283F" level="M" title="Invite link QR code" />
          </div>
        )}
        <p className="text-center text-small text-muted">
          The link works for {INVITE_EXPIRY_DAYS} days and only for one person. You can send a fresh one anytime.
        </p>
      </div>
    </div>
  );
}

/** A dialog around an existing link (design page; "Copy link again"). */
export function InviteDialog({ inviteUrl, trigger }: { inviteUrl: string; trigger: ReactNode }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY} />
        <Dialog.Content className={SHEET}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <Dialog.Title className="font-display text-h2 font-normal">Invite someone</Dialog.Title>
              <Dialog.Description className="text-muted">{WHO_SEES}</Dialog.Description>
            </div>
            <CloseButton />
          </div>
          <InviteLinkPanel inviteUrl={inviteUrl} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const OVERLAY = 'fixed inset-0 z-40 bg-brand-night/60 data-[state=open]:animate-fade-in';
export const SHEET =
  'card-solid fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col gap-6 overflow-y-auto rounded-t-card border border-line bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-fg data-[state=open]:animate-fade-up sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(520px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-card sm:p-8';
export const WHO_SEES = 'Send this private link to one person you already know. They’ll see your first name, never your answers, and you’ll never see theirs.';

export function CloseButton() {
  return (
    <Dialog.Close className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-tint" aria-label="Close">
      <X aria-hidden className="size-5" />
    </Dialog.Close>
  );
}
