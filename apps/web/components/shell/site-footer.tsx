import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

const LINKS = [
  { href: '/about', label: 'Who we are' },
  { href: '/#how', label: 'How it works' },
  { href: '/privacy', label: 'Privacy policy' },
  { href: '/privacy#terms', label: 'Terms' },
  { href: '/method', label: 'Our method' },
  { href: '/privacy#contact', label: 'Contact' },
];

/** The one footer on every page (D-092). */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto flex max-w-app flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo height={32} />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-1 gap-y-1 text-label font-semibold">
          {/* TODO(Branding sitemap "Privacy & terms /privacy"; Milestone 7): /privacy and /method pages. */}
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3 py-2.5 hover:bg-tint">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <p className="mx-auto max-w-app px-4 pb-10 text-small text-muted sm:px-8">
        ErosIQ describes how two sets of answers line up at one point in time. It can&apos;t predict whether a relationship will work. For
        people 18 and over.
      </p>
    </footer>
  );
}
