import Image from 'next/image';
import { cn } from '@/lib/utils';

// Approved logo files (Branding Specifics p.4 "Files"), copied unmodified into public/brand/.
// The light and dark files swap through CSS (--logo-light / --logo-dark, set by each theme), so there is no flash
// on first paint and a Sweetheart scope (reports) always gets the light file. Never recolour, stretch or add effects.
const FILES = {
  horizontal: { light: '/brand/erosiq-logo-horizontal-light.svg', dark: '/brand/erosiq-logo-horizontal-dark.svg', ratio: 1153.45 / 343.27 },
  stacked: { light: '/brand/erosiq-logo-light.svg', dark: '/brand/erosiq-logo-dark.svg', ratio: 810.54 / 780.58 },
  mark: { light: '/brand/erosiq-mark-light.svg', dark: '/brand/erosiq-mark-dark.svg', ratio: 389 / 504 },
} as const;

/** Minimum sizes from Branding p.3: stacked 80px wide, horizontal 120px wide, mark 40px. */
const MIN_WIDTH = { horizontal: 120, stacked: 80, mark: 40 } as const;

export function Logo({
  variant = 'horizontal',
  height = 40,
  className,
  priority,
}: {
  variant?: keyof typeof FILES;
  height?: number;
  className?: string;
  priority?: boolean;
}) {
  const f = FILES[variant];
  const width = Math.max(Math.round(height * f.ratio), MIN_WIDTH[variant]);
  const h = Math.round(width / f.ratio);
  return (
    <span className={cn('inline-flex shrink-0', className)}>
      <Image src={f.light} alt="ErosIQ" width={width} height={h} priority={priority} unoptimized className="logo-light" />
      <Image src={f.dark} alt="ErosIQ" width={width} height={h} priority={priority} unoptimized className="logo-dark" />
    </span>
  );
}
