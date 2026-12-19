import Link from 'next/link';
import { Logo } from '@/components/brand/logo';

// Same order as the header (How it works, Who we are, Pricing), then the legal and support links.
const LINKS = [
  { href: '/#how', label: 'How it works' },
  { href: '/about', label: 'Who we are' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/method', label: 'Our method' },
  { href: '/shield', label: 'ErosShield' },
  { href: '/privacy', label: 'Privacy policy' },
  { href: '/privacy#terms', label: 'Terms' },
  { href: '/privacy#contact', label: 'Contact' },
];

/** The one footer on every page (D-092). */
export function SiteFooter() {
  return (
    <footer className="relative mt-auto bg-(--surface)">
      <svg aria-hidden viewBox="0 0 1440 48" preserveAspectRatio="none" className="absolute inset-x-0 -top-[47px] h-12 w-full" style={{ fill: 'var(--surface)' }}>
        <path d="M0 48V28C240 4 480 4 720 24S1200 44 1440 18V48Z" />
      </svg>
      <div className="mx-auto flex max-w-app flex-col gap-6 px-4 pt-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo height={32} />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-1 gap-y-1 text-label font-semibold">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3 py-2.5 hover:bg-tint">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto max-w-app px-4 sm:px-8">
        <hr className="my-6 border-line" />
        <p className="max-w-[720px] text-[14px] leading-relaxed text-muted">
          ErosIQ describes how two sets of answers line up at one point in time. It can&apos;t predict whether a relationship will work. For people 18 and over.
        </p>
        <p className="pt-4 pb-[calc(2.5rem+var(--sab))] text-[14px] text-muted">© 2026 ErosIQ</p>
      </div>
    </footer>
  );
}
