'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Palette } from 'lucide-react';

/** Palette icon in the header: reopens "Choose your vibe" and returns to the page you were on. */
export function VibeButton() {
  const path = usePathname();
  const next = path.startsWith('/vibe') ? '/' : path;
  return (
    <Link
      href={`/vibe?next=${encodeURIComponent(next)}`}
      aria-label="Choose your vibe"
      title="Choose your vibe"
      className="grid size-11 shrink-0 place-items-center rounded-full text-fg hover:bg-tint"
    >
      <Palette aria-hidden className="size-5" strokeWidth={1.9} />
    </Link>
  );
}
