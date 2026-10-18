import { cn } from '@/lib/utils';

// Interim illustration set (docs/decisions.md D-042): the wireframe shows a person glyph per option and no
// artwork exists yet. Each tile uses a brand surface with an AA-contrast foreground; replace with real
// illustrations when they're drawn.
const TILES: Record<string, string> = {
  'avatar-01': 'bg-blush text-fg',
  'avatar-02': 'bg-tint text-fg',
  'avatar-03': 'bg-sel text-on-sel',
  'avatar-04': 'bg-insight text-on-insight',
  'avatar-05': 'bg-surface text-fg border border-ctl',
};

export function Avatar({ avatarKey, size = 48, className }: { avatarKey: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full', TILES[avatarKey] ?? TILES['avatar-01'], className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="9" r="4" />
        <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
      </svg>
    </span>
  );
}
