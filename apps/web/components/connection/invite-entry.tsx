'use client';

import { Dialog } from 'radix-ui';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { createInvite, requestConnection } from '@/server/actions/sessions';
import { ErosIdChip } from './eros-id-chip';
import { CloseButton, InviteLinkPanel, OVERLAY, SHEET, WHO_SEES } from './invite-dialog';

const field =
  'h-12 w-full rounded-[12px] border border-ctl bg-(--surface) px-4 text-base text-fg focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--accent)_20%,transparent)]';

/**
 * 18 · Invite dialog (wireframe 18): create + share in one dialog. A private single-use link for anyone,
 * or a request by ErosIQ ID for someone already on ErosIQ (PRD summary: "Both").
 */
export function InviteEntry({ erosId, trigger }: { erosId: string; trigger: ReactNode }) {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [email, setEmail] = useState('');
  const [link, setLink] = useState<{ url: string; sessionId: string } | null>(null);
  const [other, setOther] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'done'; text: string } | null>(null);
  const [pending, start] = useTransition();

  function reset(next: boolean) {
    setOpen(next);
    if (!next) {
      if (link) router.refresh();
      setLink(null);
      setLabel('');
      setEmail('');
      setOther('');
      setMsg(null);
    }
  }

  function create() {
    setMsg(null);
    start(async () => {
      const r = await createInvite({ label: label.trim() || null, email: email.trim() || null });
      if (r.ok) setLink({ url: r.url, sessionId: r.sessionId });
      else setMsg({ kind: 'error', text: r.reason === 'rate-limited' ? 'You’ve created a lot of invites in the last hour. Try again a little later.' : r.reason === 'invalid' ? 'Check the email address.' : 'That didn’t work. Try again.' });
    });
  }

  function request() {
    setMsg(null);
    start(async () => {
      const r = await requestConnection({ erosId: other });
      if (r.ok) {
        setOther('');
        setMsg({ kind: 'done', text: 'Sent. If that ID belongs to someone on ErosIQ, they’ll see your request on their home page.' });
        router.refresh();
      } else {
        setMsg({
          kind: 'error',
          text: r.reason === 'invalid' ? 'An ErosIQ ID looks like ER-7K2QF.' : r.reason === 'rate-limited' ? 'Too many lookups in the last hour. Try again later.' : 'That didn’t work. Try again.',
        });
      }
    });
  }

  return (
    <Dialog.Root open={open} onOpenChange={reset}>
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

          {link ? (
            <>
              <InviteLinkPanel inviteUrl={link.url} />
              <Button
                className="self-end"
                onClick={() => {
                  setOpen(false);
                  router.push(`/c/${link.sessionId}`);
                }}
              >
                Done
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5 font-semibold" htmlFor={`${id}-label`}>
                  Their first name (optional)
                  <input id={`${id}-label`} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} className={field} placeholder="Jamie" autoComplete="off" />
                  <span className="text-small font-normal text-muted">Just so you know who’s who on Home. They won’t see it.</span>
                </label>
                <label className="flex flex-col gap-1.5 font-semibold" htmlFor={`${id}-email`}>
                  Their email (optional)
                  <input id={`${id}-email`} type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="jamie@example.com" autoComplete="off" />
                  <span className="text-small font-normal text-muted">We’ll email them the link with your first name. Leave it empty to share the link yourself.</span>
                </label>
                <Button onClick={create} disabled={pending} className="self-start">
                  {pending ? 'Creating…' : 'Create my private link'}
                </Button>
              </div>

              <div className="flex items-center gap-3 text-[13px] text-muted" role="separator" aria-label="or">
                <span className="h-px flex-1 bg-line/50" />
                or
                <span className="h-px flex-1 bg-line/50" />
              </div>
              <div className="flex flex-col gap-3">
                <p className="font-semibold">Already on ErosIQ? Send a request to their ErosIQ ID</p>
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    request();
                  }}
                >
                  <label className="sr-only" htmlFor={`${id}-eros`}>
                    Their ErosIQ ID
                  </label>
                  <input
                    id={`${id}-eros`}
                    value={other}
                    onChange={(e) => setOther(e.target.value.toUpperCase())}
                    className={`${field} min-w-0 flex-[1_1_180px] font-mono`}
                    placeholder="ER-7K2QF"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <Button type="submit" variant="secondary" disabled={pending || other.trim().length < 7}>
                    Send request
                  </Button>
                </form>
                <div className="flex flex-wrap items-center gap-2 text-small text-muted">
                  Yours: <ErosIdChip erosId={erosId} />
                </div>
              </div>
            </>
          )}
          {msg && (
            <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'text-label font-semibold text-err' : 'text-label text-muted'}>
              {msg.text}
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
