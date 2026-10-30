'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleCheck, Clock, Shield } from 'lucide-react';
import { LoveLetters } from '@/components/art/line-art';
import { Avatar } from '@/components/profile/avatar';
import { Button } from '@/components/ui/button';
import { acceptInvite, declineInvite } from '@/server/actions/sessions';

/** 05 · Invitation landing (wireframe 05): what ErosIQ is, who sees what, Accept or Decline. */
export function InviteLanding({
  token,
  inviterName,
  inviterAvatar,
  mine,
  signedIn,
  hasProfile,
}: {
  token: string;
  inviterName: string;
  inviterAvatar: string;
  mine: boolean;
  signedIn: boolean;
  hasProfile: boolean;
}) {
  const router = useRouter();
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function accept() {
    setError(null);
    start(async () => {
      const r = await acceptInvite({ token });
      if (r.ok) return router.push(`/c/${r.sessionId}`);
      if (r.reason === 'sign-in') return router.push('/sign-in');
      if (r.reason === 'profile') return router.push('/welcome/profile');
      if (r.reason === 'already-connected') return setError(`You and ${inviterName} already have an open connection. You’ll find it on your home page.`);
      router.refresh();
    });
  }

  function decline() {
    start(async () => {
      await declineInvite({ token });
      setDeclined(true);
    });
  }

  if (declined) {
    return (
      <main id="main" className="mx-auto flex max-w-[640px] flex-col gap-4 px-4 py-16 sm:px-8">
        <h1 className="font-display text-h1 font-normal">Invitation declined</h1>
        <p className="text-lead text-muted">{inviterName} will see that the invitation was declined. Nothing else about you is shared.</p>
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto flex max-w-[1080px] flex-wrap items-start gap-8 px-4 py-10 sm:px-8 sm:py-16">
      <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-5 rounded-card border border-line bg-surface p-6 sm:p-9">
        <LoveLetters title="Two love letters" size={200} draw className="self-start" />
        <div className="flex items-center gap-4">
          <Avatar avatarKey={inviterAvatar} name={inviterName} size={72} />
          <div>
            <p className="text-small font-bold ui-label">Private invitation</p>
            <h1 className="font-display text-h2 font-normal sm:text-[38px] sm:leading-tight">{inviterName} invited you to compare compatibility</h1>
          </div>
        </div>
        <p className="text-lead text-muted">
          ErosIQ is a private assessment for two people who already know each other. You each answer on your own; then you both see the same Compatibility Map.
        </p>
        <ul className="flex flex-col gap-3.5">
          <li className="flex gap-3">
            <Clock aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
            About [15–20] minutes. Saves as you go.
          </li>
          <li className="flex gap-3">
            <Shield aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
            {inviterName} never sees your answers — only shared, derived results.
          </li>
          <li className="flex gap-3">
            <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
            Free to take and to see your shared map.
          </li>
        </ul>
        {mine ? (
          <p className="rounded-panel bg-tint px-5 py-4 font-semibold">This is your own invitation link. Send it to the person you want to invite.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              <Button onClick={accept} disabled={pending}>
                {signedIn && hasProfile ? 'Accept and continue' : 'Accept and sign in'}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmDecline(true)} disabled={pending} aria-expanded={confirmDecline}>
                Decline
              </Button>
            </div>
            {/* Math v5 Layer 6.8 consent: accepting is the acknowledgement that directional scores are shown. */}
            <p className="text-small text-muted">
              If either of you unlocks the detailed report, you’ll each see how well you fit the other’s stated preferences, as scores. Your individual
              answers, priorities and questions stay private.
            </p>
            <p className="text-small text-muted">Only accept if {inviterName} sent this to you. Once accepted, this link can’t be used by anyone else.</p>
          </>
        )}
        {error && (
          <p role="alert" className="text-label font-semibold text-err">
            {error}
          </p>
        )}
      </section>
      {confirmDecline && !mine && (
        <aside aria-labelledby="decline" className="flex min-w-0 flex-[1_1_300px] animate-fade-in flex-col gap-3 rounded-panel bg-tint p-5">
          <h2 id="decline" className="text-lg font-semibold">
            Decline this invitation?
          </h2>
          <p className="text-label text-muted">{inviterName} will see that the invitation was declined. Nothing else about you is shared.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={decline} disabled={pending}>
              Yes, decline
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setConfirmDecline(false)}>
              Go back
            </Button>
          </div>
        </aside>
      )}
    </main>
  );
}
