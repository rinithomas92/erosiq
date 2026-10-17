import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DesignSystem } from './design-system';

// Dev-only design system page: every token, the logo in both themes and every component, light and
// dark side by side. Hidden in production unless ENABLE_DESIGN_PAGE=true (e.g. on a preview deploy).
// Read the flag at request time, not build time.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Design system', robots: { index: false, follow: false } };

export default function DesignPage() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DESIGN_PAGE !== 'true') notFound();
  return <DesignSystem />;
}
