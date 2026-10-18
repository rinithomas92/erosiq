import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';

/** Focused header for sign-in and setup (wireframes 02–04): logo plus one quiet right-hand item. */
export function OnboardingHeader({ right }: { right?: ReactNode }) {
  return (
    <header className="border-b border-line bg-page">
      <div className="mx-auto flex h-[72px] max-w-app items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" aria-label="ErosIQ home" className="rounded-md">
          <Logo height={40} priority />
        </Link>
        {right}
      </div>
    </header>
  );
}
