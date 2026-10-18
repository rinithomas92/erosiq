import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Check, Info } from 'lucide-react';
import { InviteEntry } from '@/components/connection/invite-entry';
import { Button } from '@/components/ui/button';
import { requireProfile } from '@/server/auth/session';
import { getEditorState } from '@/server/loaders/assessment';

export const metadata: Metadata = { title: 'Assessment complete' };

// 16 · Assessment complete (wireframe 16): no confetti; points to Invite.
// TODO(technical architecture §Build plan step 5; Milestone 5): the invite dialog gets a createInvite link.
export default async function AssessmentCompletePage() {
  const [s, { profile }] = await Promise.all([getEditorState(), requireProfile()]);
  if (s.status !== 'COMPLETED') redirect('/assessment');
  return (
    <main id="main" className="mx-auto flex max-w-[720px] flex-col items-start gap-5 px-4 py-14 sm:px-8 sm:py-20">
      <span aria-hidden className="grid size-[72px] place-items-center rounded-full bg-mark text-page">
        <Check className="size-8" strokeWidth={2.4} />
      </span>
      <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">All 8 parts complete</p>
      <h1 className="font-display text-h1 font-normal sm:text-[46px]">Your compatibility profile is ready</h1>
      <p className="text-lead text-muted">
        It’s saved to your account{s.current ? ` as version ${s.current.versionNo}` : ''} and reused for every connection. You can review or update it anytime —
        past results won’t change.
      </p>
      <div className="flex w-full gap-3 rounded-panel bg-insight px-5 py-4 text-on-insight">
        <Info aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
        <span>Results need two people. Invite someone you know to see your shared Compatibility Map.</span>
      </div>
      <div className="flex flex-wrap gap-3">
        <InviteEntry inviteUrl={null} erosId={profile.erosId} trigger={<Button>Invite someone</Button>} />
        <Button asChild variant="secondary">
          <Link href="/home">Go to home</Link>
        </Button>
      </div>
    </main>
  );
}
