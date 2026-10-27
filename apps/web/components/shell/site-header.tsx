import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { InviteEntry } from '@/components/connection/invite-entry';
import { VibeButton } from '@/components/theme/vibe-button';
import { Button } from '@/components/ui/button';
import { headerState } from '@/server/loaders/header';
import { AccountMenu, MobileMenu, NavLinks, type NavLink } from './header-menus';

const PUBLIC_LINKS: NavLink[] = [
  { href: '/#how', label: 'How it works' },
  { href: '/about', label: 'Who we are' },
  { href: '/#pricing', label: 'Pricing' },
];

/**
 * The one header on every page, signed in or not (D-092): logo, nav, the palette button (Choose your vibe), then either Sign in /
 * Sign up or the account menu. Signing in adds Home, My assessment and Invite; nothing is taken away.
 */
export async function SiteHeader() {
  const h = await headerState();
  const links: NavLink[] = h.signedIn
    ? [
        ...(h.hasProfile
          ? [
              { href: '/home', label: 'Home' },
              { href: '/assessment/me', label: 'My assessment' },
            ]
          : []),
        { href: '/about', label: 'Who we are' },
      ]
    : PUBLIC_LINKS;
  const name = h.name;
  const invite = h.erosId ? (
    <InviteEntry
      erosId={h.erosId}
      trigger={
        <Button size="sm">
          <Plus aria-hidden />
          Invite someone
        </Button>
      }
    />
  ) : null;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="relative mx-auto flex h-[72px] max-w-app items-center justify-between gap-3 px-4 sm:px-8">
        <Link href={h.signedIn ? '/home' : '/'} aria-label="ErosIQ home" className="rounded-md">
          <Logo height={40} priority />
        </Link>
        <div className="flex items-center gap-1">
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            <NavLinks links={links} />
            {invite && <span className="ml-1.5">{invite}</span>}
          </nav>
          <VibeButton />
          {h.signedIn ? (
            <span className="hidden md:block">
              <AccountMenu initial={(name || 'Y').slice(0, 1).toUpperCase()} name={name || 'you'} />
            </span>
          ) : (
            <span className="hidden items-center gap-1 md:flex">
              <Link href="/sign-in" className="rounded-full px-3.5 py-2.5 text-label font-semibold hover:bg-tint">
                Sign in
              </Link>
              <Button asChild size="sm" className="ml-1">
                <Link href="/sign-up">Sign up</Link>
              </Button>
            </span>
          )}
          <MobileMenu links={links} signedIn={h.signedIn} extra={invite ? <div className="px-1 py-2">{invite}</div> : null} />
        </div>
      </div>
    </header>
  );
}
