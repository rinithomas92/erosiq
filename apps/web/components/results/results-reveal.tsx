'use client';

import { useEffect, useState } from 'react';
import { LineArt } from '@/components/art/line-art';
import type { ArtName } from '@/components/art/art-markup';
import { ThemeMoment } from '@/components/theme/theme-slots';
import { useVibe } from '@/components/theme/use-vibe';
import type { ThemeId } from '@/themes';

// The 64px badge each theme keeps after its reveal (line-art README).
const BADGE: Record<ThemeId, ArtName> = {
  sweetheart: 'love-letters',
  'plush-picnic': 'bicycle',
  'rainy-cafe': 'latte-cups',
  'golden-boardwalk': 'message-bottle',
  'cloud-nine': 'heart-balloon',
  moonlit: 'wine-glasses',
  'velvet-rose': 'wine-glasses',
};
import { cn } from '@/lib/utils';

/**
 * The one-time reveal (UI brief 9.3): plays once at full panel width (~240px tall), then collapses to a 64px badge
 * beside the heading so the score moves up. Already seen (or reduced motion): straight to the badge.
 */
export function ResultsReveal({ sessionId }: { sessionId: string }) {
  const { id } = useVibe();
  const key = `erosiq-reveal-${sessionId}`;
  const [small, setSmall] = useState(true);
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(key) === '1';
    } catch {
      // Storage blocked: just play it.
    }
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- play-once decision needs the browser's storage
    setSmall(false);
    const t = setTimeout(() => {
      setSmall(true);
      try {
        localStorage.setItem(key, '1');
      } catch {
        // Fine: it may play again next visit.
      }
    }, 4500);
    return () => clearTimeout(t);
  }, [key]);
  return (
    <div className={cn('flex justify-center overflow-hidden transition-[height,width] duration-500 ease-out', small ? 'h-16 w-[86px] shrink-0' : 'h-[240px] w-full')}>
      {small ? <LineArt name={BADGE[id]} size={86} title="Your results are ready" /> : <ThemeMoment name="results" className="h-full w-full [&>div]:h-full [&>div]:max-w-none" />}
    </div>
  );
}
