import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignInCard } from '@/components/auth/sign-in-card';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { googleEnabled } from '@/server/auth/auth';
import { getCurrentUser } from '@/server/auth/session';
import { pendingInviterName } from '@/server/loaders/invite';

export const metadata: Metadata = { title: 'Sign up or log in' };

// 02 · Sign up / Log in  /auth
export default async function AuthPage() {
  if (await getCurrentUser()) redirect('/welcome');
  const inviter = await pendingInviterName();
  return (
    <>
      <OnboardingHeader
        right={
          <Link href="/" className="rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
            Back to home
          </Link>
        }
      />
      <main id="main" className="flex flex-col items-center gap-6 px-4 py-12 sm:py-20">
        {inviter && <p className="w-full max-w-[480px] rounded-panel bg-tint px-5 py-3 text-label font-semibold">You’re joining {inviter}’s invitation.</p>}
        <SignInCard googleEnabled={googleEnabled()} />
      </main>
    </>
  );
}
