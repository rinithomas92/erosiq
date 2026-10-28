import type { ReactNode } from 'react';
import { PageFrame } from '@/components/shell/page-frame';
import { CoupleWalk } from '@/components/theme/couple-art';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <PageFrame>
      {children}
      <CoupleWalk className="mx-auto mb-10 max-w-[200px]" />
    </PageFrame>
  );
}
