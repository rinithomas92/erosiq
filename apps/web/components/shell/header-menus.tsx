'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, LogOut, UserRound, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MobileSheet } from './mobile-sheet';

export interface NavLink {
  href: string;
  label: string;
}

/** Closes on outside click, Escape and navigation (it is open only on the page it was opened on). */
function useDisclosure() {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => setOpenOn((typeof v === 'function' ? v(open) : v) ? path : null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpenOn(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

async function signOut() {
  // Loaded on click, so the auth client is not part of every page's first load (docs/perf).
  const { authClient } = await import('@/lib/auth-client');
  await authClient.signOut().catch(() => undefined);
  // A full load, so no page cached by the client router still shows the signed-in view.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
  window.location.assign('/');
}

export function NavLinks({ links, className }: { links: NavLink[]; className?: string }) {
  const path = usePathname();
  return (
    <>
      {links.map((l) => {
        const active = !l.href.includes('#') && (path === l.href || path.startsWith(`${l.href}/`));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? 'page' : undefined}
            className={cn('rounded-full px-3.5 py-2.5 text-label font-semibold hover:bg-tint', active && 'bg-tint', className)}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}

/** Signed-in account menu: Profile · My connections · Sign out. */
export function AccountMenu({ initial, name }: { initial: string; name: string }) {
  const { open, setOpen, ref } = useDisclosure();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 hover:bg-tint"
      >
        <span className="grid size-9 place-items-center rounded-full bg-tint font-bold text-fg">{initial}</span>
        <span className="sr-only">Account menu for {name}</span>
        <ChevronDown aria-hidden className="size-4" />
      </button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-40 mt-2 flex w-60 flex-col rounded-panel border border-line bg-surface p-1.5 animate-fade-in">
          <p className="px-3 pt-2 pb-1.5 text-small text-muted">Signed in as {name}</p>
          <MenuItem href="/settings" icon={<UserRound aria-hidden className="size-4" />}>
            Profile
          </MenuItem>
          <MenuItem href="/home" icon={<Users aria-hidden className="size-4" />}>
            My connections
          </MenuItem>
          <button role="menuitem" type="button" onClick={signOut} className="flex min-h-11 items-center gap-2.5 rounded-control px-3 text-left font-semibold hover:bg-tint">
            <LogOut aria-hidden className="size-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function MenuItem({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link role="menuitem" href={href} className="flex min-h-11 items-center gap-2.5 rounded-control px-3 font-semibold hover:bg-tint">
      {icon}
      {children}
    </Link>
  );
}

/** Phones: the same links and account items in a bottom sheet, with the theme picker (components/shell/mobile-sheet.tsx). */
export function MobileMenu({ links, signedIn, extra }: { links: NavLink[]; signedIn: boolean; extra?: ReactNode }) {
  return <MobileSheet links={links} signedIn={signedIn} extra={extra} onSignOut={signOut} />;
}
