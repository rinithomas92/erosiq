import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthArt } from '@/components/auth/auth-art';
import { AuthForm } from '@/components/auth/auth-form';
import { googleEnabled } from '@/server/auth/auth';
import { getCurrentUser, safeNext } from '@/server/auth/session';
import { pendingInviterName } from '@/server/loaders/invite';

export const metadata: Metadata = { title: 'Sign in' };

// Sign in (D-090): Google, email + password or phone + password. Split layout: art left, form right (UI brief 2.3).
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next ?? '/welcome');
  const inviter = await pendingInviterName();
  return (
    <main id="main" className="mx-auto grid w-full max-w-app flex-1 items-center gap-8 px-4 py-10 sm:px-8 sm:py-16 lg:grid-cols-2">
      <AuthArt />
      <div className="flex flex-col items-center gap-6">
        {inviter && <p className="w-full max-w-[460px] rounded-panel bg-tint px-5 py-3 text-label font-semibold">You’re joining {inviter}’s invitation.</p>}
        <AuthForm mode="sign-in" googleEnabled={googleEnabled()} next={next} />
      </div>
    </main>
  );
}
