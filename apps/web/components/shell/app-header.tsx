'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ClipboardList, House, Plus, UserRound } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { InviteEntry } from '@/components/connection/invite-entry';
import { cn } from '@/lib/utils';

/**
 * Signed-in app shell (Branding: "Navigation (signed in)"): Home · My assessment · Invite someone
 * (primary button) · Account. Nothing else. On phones the same four items sit in a bottom bar so they
 * stay within thumb reach.
 *
 * TODO(technical architecture - mvp.md §Build plan step 3; Milestone 3): initial and invite link come
 * from the signed-in profile and createInvite.
 */
const NAV = [
  { href: '/home', label: 'Home', icon: House },
  { href: '/assessment/me', label: 'My assessment', icon: ClipboardList },
] as const;

export function AppHeader({ initial, erosId, inviteUrl }: { initial: string; erosId: string; inviteUrl: string | null }) {
  const path = usePathname();
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-page">
        <div className="mx-auto flex h-[72px] max-w-app items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/home" aria-label="ErosIQ home" className="rounded-md">
            <Logo height={40} priority />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1.5 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={isActive(n.href) ? 'page' : undefined}
                className={cn('rounded-full px-4 py-2.5 text-label font-semibold hover:bg-tint', isActive(n.href) && 'bg-tint')}
              >
                {n.label}
              </Link>
            ))}
            <InviteEntry
              inviteUrl={inviteUrl}
              erosId={erosId}
              trigger={
                <Button size="sm" className="ml-1.5">
                  <Plus aria-hidden />
                  Invite someone
                </Button>
              }
            />
            <Link
              href="/settings"
              aria-label="Account and settings"
              aria-current={isActive('/settings') ? 'page' : undefined}
              className="ml-1.5 grid size-11 place-items-center rounded-full bg-blush font-bold"
            >
              {initial}
            </Link>
          </nav>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-md grid-cols-4 items-center">
          {NAV.map((n) => (
            <li key={n.href} className="flex justify-center">
              <Link
                href={n.href}
                aria-current={isActive(n.href) ? 'page' : undefined}
                className={cn('flex min-h-12 min-w-16 flex-col items-center justify-center gap-0.5 rounded-panel px-2 text-small font-semibold', isActive(n.href) && 'bg-tint')}
              >
                <n.icon aria-hidden className="size-5" strokeWidth={1.9} />
                {n.label === 'My assessment' ? 'Assessment' : n.label}
              </Link>
            </li>
          ))}
          <li className="flex justify-center">
            <InviteEntry
              inviteUrl={inviteUrl}
              erosId={erosId}
              trigger={
                <button
                  type="button"
                  className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-panel px-2 text-small font-semibold"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-action text-on-action">
                    <Plus aria-hidden className="size-4" strokeWidth={2.5} />
                  </span>
                  Invite
                </button>
              }
            />
          </li>
          <li className="flex justify-center">
            <Link
              href="/settings"
              aria-current={isActive('/settings') ? 'page' : undefined}
              className={cn('flex min-h-12 min-w-16 flex-col items-center justify-center gap-0.5 rounded-panel px-2 text-small font-semibold', isActive('/settings') && 'bg-tint')}
            >
              <UserRound aria-hidden className="size-5" strokeWidth={1.9} />
              Account
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
