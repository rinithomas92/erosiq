import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Check, Info } from 'lucide-react';
import { InviteEntry } from '@/components/connection/invite-entry';
import { MomentPage } from '@/components/theme/theme-slots';
import { TwoCups } from '@/components/art/line-art';
import { Button } from '@/components/ui/button';
import { requireProfile } from '@/server/auth/session';
import { getEditorState } from '@/server/loaders/assessment';
import { listConnections } from '@/server/loaders/connections';

export const metadata: Metadata = { title: 'Assessment complete' };

// 16 · Assessment complete (wireframe 16): no confetti; points to Invite.
export default async function AssessmentCompletePage() {
  const [s, { profile }] = await Promise.all([getEditorState(), requireProfile()]);
  if (s.status !== 'COMPLETED') redirect('/assessment');
  // A connection waiting for this person to review and confirm leads the way; otherwise invite someone.
  const confirmNext = (await listConnections()).find((c) => c.status === 'review') ?? null;
  return (
    <main id="main" className="mx-auto flex max-w-[960px] flex-wrap items-center gap-10 px-4 py-14 sm:px-8 sm:py-20">
      <MomentPage />
      <div className="flex min-w-0 flex-[1_1_420px] flex-col items-start gap-5">
      <p className="ui-label flex items-center gap-2">
        <Check aria-hidden className="size-4" strokeWidth={2.4} />
        All 8 parts complete
      </p>
      <h1 className="font-display text-h1 font-normal">Your part is done</h1>
      <p className="max-w-[600px] text-[19px] leading-relaxed text-muted">
        {s.current && s.current.versionNo >= 2
          ? `Saved as version ${s.current.versionNo}. It’s reused for every connection, and past results won’t change.`
          : 'It’s saved to your account and reused for every connection. You can review or update it anytime; past results won’t change.'}
      </p>
      {confirmNext ? (
        <div className="flex w-full gap-3 rounded-panel border border-line bg-tint px-5 py-4 text-[15px] text-fg">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
          <span>Next: review your answers and confirm them for your connection with {confirmNext.name}. Nothing is shared until you do.</span>
        </div>
      ) : (
      <div className="flex w-full gap-3 rounded-panel border border-line bg-tint px-5 py-4 text-[15px] text-fg">
        <Info aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
        <span>Results need two people. Invite someone you know to see your shared Compatibility Map.</span>
      </div>
      )}
      <div className="flex flex-wrap gap-3">
        {confirmNext ? (
          <Button asChild>
            <Link href={`/c/${confirmNext.id}/review`}>Back to you &amp; {confirmNext.name ?? 'your partner'}</Link>
          </Button>
        ) : (
          <InviteEntry erosId={profile.erosId} trigger={<Button>Invite someone</Button>} />
        )}
        <Button asChild variant="secondary">
          <Link href="/home">Go to home</Link>
        </Button>
      </div>
      </div>
      <TwoCups title="Two cups side by side" size={260} draw className="min-w-0 flex-[1_1_260px]" />
    </main>
  );
}
