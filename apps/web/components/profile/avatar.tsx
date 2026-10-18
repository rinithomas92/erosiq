import { cn } from '@/lib/utils';

// Stand-in avatars (docs/decisions.md D-042, approved as interim 18 Oct 2026): the person's initials on a
// tile from the brand palette, each with an AA-contrast foreground. No illustrated faces or figures, so
// nothing implies gender, skin tone or age. Replacing them is a launch blocker.
const TILES: Record<string, string> = {
  'avatar-01': 'bg-blush text-fg',
  'avatar-02': 'bg-tint text-fg',
  'avatar-03': 'bg-sel text-on-sel dark:bg-blush dark:text-fg',
  'avatar-04': 'bg-insight text-on-insight',
  'avatar-05': 'bg-surface text-fg border border-ctl',
};

/** Up to two letters from the first name ("Mary Ann" → "MA"); empty when there is no name yet. */
export function initials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/[\s-]+/).filter(Boolean);
  return words.slice(0, 2).map((w) => Array.from(w)[0]!.toLocaleUpperCase()).join('');
}

export function Avatar({
  avatarKey,
  name,
  size = 48,
  className,
  photoUrl,
}: {
  avatarKey: string;
  name: string | null | undefined;
  size?: number;
  className?: string;
  /** Optional uploaded photo (short-lived signed URL, D-075); the initials tile is the fallback. */
  photoUrl?: string | null | undefined;
}) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URLs can't go through the image optimiser
    return <img src={photoUrl} alt="" aria-hidden width={size} height={size} className={cn('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full font-semibold select-none', TILES[avatarKey] ?? TILES['avatar-01'], className)}
      style={{ width: size, height: size, fontSize: Math.max(14, Math.round(size * 0.4)) }}
    >
      {initials(name)}
    </span>
  );
}
