import type { ReactNode } from 'react';

/**
 * Step bar for sign-up setup, invites and admin (wireframes 02–04). The site header above it is the same on
 * every page (D-092); this bar only carries the page's one quiet right-hand item.
 */
export function OnboardingHeader({ right }: { right?: ReactNode }) {
  if (!right) return null;
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto flex min-h-12 max-w-app items-center justify-end gap-4 px-4 py-1.5 sm:px-8">{right}</div>
    </div>
  );
}
