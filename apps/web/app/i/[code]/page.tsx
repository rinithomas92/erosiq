import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { InviteLanding } from '@/components/connection/invite-landing';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { PageFrame } from '@/components/shell/page-frame';
import { MomentPage } from '@/components/theme/theme-slots';
import { Button } from '@/components/ui/button';
import { invitePage } from '@/server/loaders/invite';

export const metadata: Metadata = { title: 'Your invitation', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ code: string }> };

// 05 · Invitation landing and 06 · Invitation unavailable  /i/:code (wireframes 05–06). Readable before
// sign-up. Every ended, used or unknown link shows the same neutral page.
export default async function InvitationPage({ params }: Props) {
  const { code } = await params;
  const { preview, signedIn, hasProfile } = await invitePage(code);
  const right = signedIn ? (
    <Link href="/home" className="rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
      Home
    </Link>
  ) : (
    <Link href="/sign-in" className="rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
      Log in
    </Link>
  );

  if (!preview.ok) {
    return (
      <PageFrame>
        <MomentPage />
        <OnboardingHeader right={right} />
        <main id="main" className="mx-auto flex max-w-[640px] flex-col items-start gap-5 px-4 py-16 sm:px-8 sm:py-24">
          <span aria-hidden className="grid size-16 place-items-center rounded-full bg-tint">
            <Mail className="size-7" strokeWidth={1.8} />
          </span>
          <h1 className="font-display text-h1 font-normal">This invitation isn’t available</h1>
          <p className="text-lead text-muted">
            It may have expired, been cancelled or declined, or already been accepted by someone else. If you were expecting it, ask the person who sent it for a new
            link.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/">Learn about ErosIQ</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={signedIn ? '/home' : '/sign-in'}>{signedIn ? 'Go to home' : 'Sign in'}</Link>
            </Button>
          </div>
        </main>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <MomentPage />
      <OnboardingHeader right={right} />
      <InviteLanding token={code} inviterName={preview.inviterName} inviterAvatar={preview.inviterAvatar} mine={preview.mine} signedIn={signedIn} hasProfile={hasProfile} />
    </PageFrame>
  );
}
