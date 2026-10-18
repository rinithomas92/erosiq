import type { ReactNode } from 'react';
import { AppHeader } from '@/components/shell/app-header';
import { requireProfile } from '@/server/auth/session';

// Signed-in shell: Home · My assessment · Invite someone · Account (Branding: Navigation).
export default async function MainLayout({ children }: { children: ReactNode }) {
  const { profile } = await requireProfile();
  return (
    <>
      <AppHeader initial={profile.firstName.slice(0, 1).toUpperCase()} erosId={profile.erosId} inviteUrl={null} />
      <main id="main" className="mx-auto max-w-app px-4 pt-8 pb-28 sm:px-8 sm:pt-12 md:pb-16">
        {children}
      </main>
    </>
  );
}
