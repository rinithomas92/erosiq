import type { ReactNode } from 'react';
import { requireProfile } from '@/server/auth/session';

// Signed-in pages. The header and footer come from the root layout and are the same everywhere (D-092).
export default async function MainLayout({ children }: { children: ReactNode }) {
  await requireProfile();
  return (
    <main id="main" className="mx-auto w-full max-w-app px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      {children}
    </main>
  );
}
