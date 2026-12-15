import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ClipboardList, Send } from 'lucide-react';
import { InviteEntry } from '@/components/connection/invite-entry';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { redirect } from 'next/navigation';
import { requireProfile } from '@/server/auth/session';
import { pendingInvitePath } from '@/server/loaders/invite';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Where would you like to start?' };

const card = 'group flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-7 text-left transition-transform duration-150 ease-out active:scale-[0.99] hover:bg-tint';

// 04 · First step  /welcome/next (Branding wireframe 04): assessment first (recommended) or invite first.
export default async function NextStepPage() {
  const { user, profile } = await requireProfile();
  // Someone who arrived through an invitation goes straight back to it after setting up their profile.
  const invite = await pendingInvitePath(user.id);
  if (invite) redirect(invite);
  return (
    <>
      <OnboardingHeader right={<span className="text-label text-muted">Setting up · 2 of 2</span>} />
      <main id="main" className="mx-auto flex max-w-[960px] flex-col gap-8 px-4 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-2">
          <h1 className="animate-fade-up font-display text-h1 font-normal">Where would you like to start, {profile.firstName}?</h1>
          <p className="text-lead text-muted">Either order works. Results appear once you’ve both finished.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/assessment" className={cn(card, 'border-2 border-fg')}>
            <span className="self-start rounded-full bg-tint px-3 py-1 text-small font-bold">Recommended</span>
            <ClipboardList aria-hidden className="size-7" strokeWidth={1.6} />
            <span className="font-display text-h3">Start my assessment</span>
            <span className="text-muted">About [15–20] minutes. Saves as you go, so you can stop anytime.</span>
            <span className="mt-auto inline-flex items-center gap-1 font-semibold">
              Begin <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
          <InviteEntry
           
            erosId={profile.erosId}
            trigger={
              <button type="button" className={card}>
                <span className="h-7" aria-hidden />
                <Send aria-hidden className="size-7" strokeWidth={1.6} />
                <span className="font-display text-h3">Invite someone first</span>
                <span className="text-muted">Send a private link now. They can start while you finish yours.</span>
                <span className="mt-auto inline-flex items-center gap-1 font-semibold">
                  Create an invite <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            }
          />
        </div>
        <Link href="/home" className="self-center rounded-full px-4 py-3 font-semibold underline hover:bg-tint">
          Skip for now — go to my home
        </Link>
      </main>
    </>
  );
}
