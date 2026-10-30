import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/auth/reset-forms';

export const metadata: Metadata = { title: 'Choose a new password' };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main id="main" className="flex flex-1 flex-col items-center px-4 py-12 sm:py-20">
      <ResetPasswordForm token={token ?? null} />
    </main>
  );
}
