import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignInCard } from '@/components/auth/sign-in-card';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { googleEnabled } from '@/server/auth/auth';
import { getCurrentUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Sign up or log in' };

// 02 · Sign up / Log in  /auth
export default async function AuthPage() {
  if (await getCurrentUser()) redirect('/welcome');
  return (
    <>
      <OnboardingHeader
        right={
          <Link href="/" className="rounded-full px-3 py-2.5 text-label font-semibold underline hover:bg-tint">
            Back to home
          </Link>
        }
      />
      <main id="main" className="flex justify-center px-4 py-12 sm:py-20">
        {/* TODO(Branding wireframe 02 "invite banner"; Milestone 5): "You're joining [name]'s invitation." */}
        <SignInCard googleEnabled={googleEnabled()} />
      </main>
    </>
  );
}
