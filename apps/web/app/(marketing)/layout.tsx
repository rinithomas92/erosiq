import type { ReactNode } from 'react';
import { PageFrame } from '@/components/shell/page-frame';

// Public pages. Header and footer come from the root layout (D-092).
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <PageFrame>
      <main id="main">{children}</main>
    </PageFrame>
  );
}
