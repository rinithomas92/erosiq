import { IdCard, Info, ScanFace, Smartphone } from 'lucide-react';
import { BADGE_DISCLAIMER, BADGES, type BadgeId } from '@erosiq/content';
import { cn } from '@/lib/utils';

// The three verification badges. Shape and border come from the theme (.sh-seal in styles/theme-motion.css); the label is always
// text, and an earned badge also carries a word, so nothing relies on colour alone. A partner only ever sees yes/no.

const ICONS: Record<BadgeId, typeof Smartphone> = { phone: Smartphone, live: ScanFace, identity: IdCard };

export interface BadgeSet {
  phoneVerified: boolean;
  livePersonVerified: boolean;
  identityVerified: boolean;
}

const earned = (b: BadgeSet, id: BadgeId) => (id === 'phone' ? b.phoneVerified : id === 'live' ? b.livePersonVerified : b.identityVerified);

export function BadgeSeal({ id, on, size = 'md', fresh = false }: { id: BadgeId; on: boolean; size?: 'sm' | 'md'; fresh?: boolean }) {
  const Icon = ICONS[id];
  const meta = BADGES.find((b) => b.id === id)!;
  return (
    <span
      data-earned={on}
      className={cn('sh-seal inline-flex shrink-0 items-center justify-center', size === 'md' ? 'size-12' : 'size-9', on && fresh && 'sh-seal-on')}
      title={`${meta.title}${on ? '' : ' (not yet)'}`}
    >
      <Icon aria-hidden className={size === 'md' ? 'size-6' : 'size-[18px]'} strokeWidth={1.8} />
    </span>
  );
}

/** The disclaimer, as a plain info line (visible, for screen readers and touch) rather than a hover-only tooltip. */
export function BadgeDisclaimer({ className }: { className?: string }) {
  return (
    <p className={cn('flex items-start gap-2 text-small text-muted', className)}>
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{BADGE_DISCLAIMER}</span>
    </p>
  );
}

/** A compact row of the three badges with their names. `label` says whose they are ("Your badges", "Alex’s badges"). */
export function BadgeRow({ badges, label, fresh = false, disclaimer = true, compact = false }: { badges: BadgeSet; label: string; fresh?: boolean; disclaimer?: boolean; compact?: boolean }) {
  return (
    <section aria-label={label} className="flex flex-col gap-3">
      <p className="ui-label">{label}</p>
      <ul className={cn('flex flex-wrap gap-x-5 gap-y-3', compact && 'gap-x-3')}>
        {BADGES.map((b) => {
          const on = earned(badges, b.id);
          return (
            <li key={b.id} className="flex items-center gap-2.5">
              <BadgeSeal id={b.id} on={on} fresh={fresh && on} size={compact ? 'sm' : 'md'} />
              <span className="flex flex-col leading-tight">
                <span className={cn('text-label font-semibold', !on && 'text-muted')}>{b.title}</span>
                <span className="text-[13px] text-muted">{on ? 'Earned' : 'Not yet'}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {disclaimer && <BadgeDisclaimer />}
    </section>
  );
}
