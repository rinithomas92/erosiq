import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

/** Public header (Branding wireframe 01): How it works · Privacy · Pricing · Log in · Get started. */
export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[72px] max-w-app items-center justify-between gap-3 px-4 sm:px-8">
        <Link href="/" aria-label="ErosIQ home" className="rounded-md">
          <Logo height={40} priority />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          <a href="#how" className="hidden rounded-full px-3.5 py-2.5 text-label font-semibold hover:bg-tint lg:inline-block">
            How it works
          </a>
          <a href="#privacy" className="hidden rounded-full px-3.5 py-2.5 text-label font-semibold hover:bg-tint lg:inline-block">
            Privacy
          </a>
          <a href="#pricing" className="hidden rounded-full px-3.5 py-2.5 text-label font-semibold hover:bg-tint lg:inline-block">
            Pricing
          </a>
          <Link href="/auth" className="rounded-full px-3.5 py-2.5 text-label font-semibold hover:bg-tint">
            Log in
          </Link>
          <Button asChild size="sm" className="ml-1 hidden sm:inline-flex">
            <Link href="/auth">Get started</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-app flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo height={32} />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-2 gap-y-1 text-label font-semibold">
          {/* Wireframe 01 footer. /privacy and /method are public pages from the Branding sitemap.
              TODO(Branding sitemap "Privacy & terms /privacy"; Milestone 7): build them, and set the
              contact address once the domain is bought. */}
          <Link href="/privacy" className="rounded-full px-3 py-2.5 hover:bg-tint">
            Privacy policy
          </Link>
          <Link href="/privacy#terms" className="rounded-full px-3 py-2.5 hover:bg-tint">
            Terms
          </Link>
          <Link href="/method" className="rounded-full px-3 py-2.5 hover:bg-tint">
            Our method
          </Link>
          <Link href="/privacy#contact" className="rounded-full px-3 py-2.5 hover:bg-tint">
            Contact
          </Link>
        </nav>
      </div>
      <p className="mx-auto max-w-app px-4 pb-10 text-small text-muted sm:px-8">
        ErosIQ describes how two sets of answers line up at one point in time. It can&apos;t predict whether a
        relationship will work. For people 18 and over.
      </p>
    </footer>
  );
}
