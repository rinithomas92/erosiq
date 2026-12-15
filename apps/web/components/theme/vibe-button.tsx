'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Palette } from 'lucide-react';

/** Palette icon in the header: reopens "Choose your vibe" and returns to the page you were on. Active (accent dot) on the picker. */
export function VibeButton() {
  const path = usePathname();
  const onPicker = path.startsWith('/vibe');
  const next = onPicker ? '/' : path;
  return (
    <Link
      href={`/vibe?next=${encodeURIComponent(next)}`}
      aria-label="Change theme"
      aria-current={onPicker ? 'page' : undefined}
      title="Change theme"
      className="relative hidden size-12 shrink-0 place-items-center rounded-full text-fg transition-transform duration-150 ease-out active:scale-95 hover:bg-tint md:grid"
    >
      <Palette aria-hidden className="size-5" strokeWidth={1.9} />
      {onPicker && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-accent" />}
    </Link>
  );
}
