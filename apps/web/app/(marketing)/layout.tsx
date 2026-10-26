import type { ReactNode } from 'react';

// Public pages. Header and footer come from the root layout (D-092).
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <main id="main">{children}</main>;
}
