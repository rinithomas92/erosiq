import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/reset-forms';

export const metadata: Metadata = { title: 'Reset your password' };

export default function Page() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center px-4 py-12 sm:py-20">
      <ForgotPasswordForm />
    </main>
  );
}
