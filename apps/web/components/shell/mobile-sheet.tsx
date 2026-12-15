'use client';

import Link from 'next/link';
import { Dialog, RadioGroup } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { Check, LogOut, Menu, UserRound, Users, X } from 'lucide-react';
import { useVibe } from '@/components/theme/use-vibe';
import { cn } from '@/lib/utils';
import { THEME_IDS, THEMES, isThemeId } from '@/themes';

export interface SheetLink {
  href: string;
  label: string;
}

const row =
  'flex min-h-14 w-full items-center gap-3 rounded-control px-4 text-left text-base font-semibold text-fg transition-transform duration-150 ease-out active:scale-[0.98] hover:bg-tint';

/**
 * Phones: one menu button in a compact header opens a bottom sheet with the nav, the account items and the
 * theme picker (all seven themes). Same links as the desktop header, nothing added or removed. Rows are
 * whole-row 56px targets; the sheet slides on transform and fades the scrim on opacity only.
 */
export function MobileSheet({
  links,
  signedIn,
  extra,
  onSignOut,
}: {
  links: SheetLink[];
  signedIn: boolean;
  extra?: ReactNode;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { id, choose } = useVibe();
  const close = () => setOpen(false);
  const item = (href: string, label: string, icon?: ReactNode) => (
    <Dialog.Close asChild key={href + label}>
      <Link href={href} className={row}>
        {icon}
        {label}
      </Link>
    </Dialog.Close>
  );

  return (
    <div className="md:hidden">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <button type="button" className="grid size-12 place-items-center rounded-full transition-transform duration-150 ease-out active:scale-95 hover:bg-tint">
            <Menu aria-hidden className="size-6" />
            <span className="sr-only">Open menu</span>
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-scrim fixed inset-0 z-50 bg-fg/40" />
          <Dialog.Content
            aria-describedby={undefined}
            className="sheet-panel fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-[560px] flex-col rounded-t-card border border-b-0 border-line bg-page"
          >
            <div className="flex items-center justify-between px-4 pt-3">
              <span aria-hidden className="ml-1 h-1.5 w-10 rounded-full bg-line" />
              <Dialog.Close className="grid size-12 place-items-center rounded-full transition-transform duration-150 ease-out active:scale-95 hover:bg-tint">
                <X aria-hidden className="size-6" />
                <span className="sr-only">Close menu</span>
              </Dialog.Close>
            </div>
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <div className="flex flex-col gap-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1.25rem+var(--sab))]">
              <nav aria-label="Main" className="flex flex-col gap-1">
                {links.map((l) => item(l.href, l.label))}
              </nav>
              {extra && <div className="px-1 py-2">{extra}</div>}
              <hr className="my-2 border-line" />
              {signedIn ? (
                <>
                  {item('/settings', 'Profile', <UserRound aria-hidden className="size-5" />)}
                  {item('/home', 'My connections', <Users aria-hidden className="size-5" />)}
                  <button type="button" onClick={() => { close(); onSignOut(); }} className={row}>
                    <LogOut aria-hidden className="size-5" />
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  {item('/sign-in', 'Sign in')}
                  {item('/sign-up', 'Create an account')}
                </>
              )}
              <hr className="my-2 border-line" />
              <p className="ui-label px-4 pt-1 pb-2">Choose your vibe</p>
              <RadioGroup.Root
                aria-label="Theme"
                value={id}
                onValueChange={(v) => isThemeId(v) && void choose(v, signedIn)}
                className="grid grid-cols-2 gap-2 px-1"
              >
                {THEME_IDS.map((t) => {
                  const c = THEMES[t];
                  return (
                    <RadioGroup.Item
                      key={t}
                      value={t}
                      style={{ backgroundColor: c.chrome }}
                      className={cn(
                        'relative flex min-h-14 items-center justify-between gap-2 rounded-control border border-ctl px-3.5 text-left text-[15px] font-semibold transition-transform duration-150 ease-out active:scale-[0.97]',
                        c.mode === 'light' ? 'text-brand-ink' : 'text-brand-ivory',
                        'data-[state=checked]:border-2 data-[state=checked]:border-accent data-[state=checked]:px-[13px]',
                      )}
                    >
                      <span>{c.name}</span>
                      <RadioGroup.Indicator className="grid size-6 place-items-center rounded-full bg-accent text-on-action">
                        <Check aria-hidden className="size-3.5" strokeWidth={3} />
                        <span className="sr-only">Selected</span>
                      </RadioGroup.Indicator>
                    </RadioGroup.Item>
                  );
                })}
              </RadioGroup.Root>
              <Dialog.Close asChild>
                <Link href={`/vibe`} className={cn(row, 'mt-1 justify-center text-[15px] underline underline-offset-4')}>
                  See each vibe in full
                </Link>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
