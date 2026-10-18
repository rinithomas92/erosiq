'use client';

import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { ReactNode } from 'react';
import { ErosIdChip } from './eros-id-chip';
import { InviteDialog } from './invite-dialog';

/**
 * The header's "Invite someone" entry. With an invite link it opens the invite dialog (wireframe 18).
 * Until invites exist it shows the person's ErosIQ ID and its QR code (the QR encodes the ID only;
 * architecture "ErosIQ ID").
 * TODO(technical architecture - mvp.md §Build plan step 5; Milestone 5): createInvite supplies inviteUrl.
 */
export function InviteEntry({ inviteUrl, erosId, trigger }: { inviteUrl: string | null; erosId: string; trigger: ReactNode }) {
  if (inviteUrl) return <InviteDialog inviteUrl={inviteUrl} trigger={trigger} />;
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-brand-night/60 data-[state=open]:animate-fade-in" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col gap-6 overflow-y-auto rounded-t-card border border-line bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-fg data-[state=open]:animate-fade-up sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(480px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-card sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <Dialog.Title className="font-display text-h2 font-normal">Your ErosIQ ID</Dialog.Title>
              <Dialog.Description className="text-muted">
                Private invite links open in the next update. Your ID is how people already on ErosIQ will add you. It shows only your
                ID, never your answers.
              </Dialog.Description>
            </div>
            <Dialog.Close className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-tint" aria-label="Close">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <div className="flex flex-col items-center gap-4">
            <ErosIdChip erosId={erosId} />
            <div className="theme-light rounded-panel border border-line bg-surface p-4">
              <QRCodeSVG value={erosId} size={168} bgColor="#FFFDFB" fgColor="#48283F" level="M" title={`QR code for ${erosId}`} />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
