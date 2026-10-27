import type { ReactNode } from 'react';
import { PageFrame } from '@/components/shell/page-frame';
import { requireProfile } from '@/server/auth/session';

// Signed-in pages. The header and footer come from the root layout and are the same everywhere (D-092).
export default async function MainLayout({ children }: { children: ReactNode }) {
  await requireProfile();
  return (
    <PageFrame>
      <main id="main" className="px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
        {children}
      </main>
    </PageFrame>
  );
}
