import type { ReactNode } from 'react';
import { REPORT_V5 } from '@erosiq/content';
import type { PublicScore } from '@/server/loaders/report';
import { cn } from '@/lib/utils';

// Small, theme-aware building blocks for the free result and the report. Colours come from role tokens only,
// so every chart reads in light and dark. No red/green verdicts: direction is always also said in text.

export const signed = (x: number, digits = 1) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(digits)}`;

/** "68 / 100", or the band with the precision note, or "Not enough answers". Never a made-up number. */
export function ScoreValue({ s, size = 'lg', note = true }: { s: PublicScore | null; size?: 'xl' | 'lg' | 'md' | 'sm'; note?: boolean }) {
  if (!s) return <span className="font-semibold text-muted">{REPORT_V5.notes.notEnough}</span>;
  if (!s.numeric) {
    return (
      <span className="flex flex-col gap-0.5">
        <span className={cn('font-semibold', size === 'sm' ? 'text-label' : 'text-base')}>{s.band ?? 'Band only'}</span>
        {note && <span className="text-small text-muted">Not precise enough for a number yet</span>}
      </span>
    );
  }
  const big = { xl: 'text-[64px] leading-none', lg: 'text-[44px] leading-none', md: 'text-[28px] leading-none', sm: 'text-lead leading-none' }[size];
  return (
    <span className="inline-flex items-baseline gap-1.5 tabular">
      <span className={cn('font-display font-normal', big)}>{s.score}</span>
      <span className="text-label font-semibold text-muted">/ 100</span>
    </span>
  );
}

export function rangeText(s: PublicScore | null) {
  return s && s.numeric ? `likely ${s.lo}–${s.hi}` : null;
}

/**
 * A 0–100 track: the likely range as a band, the score as a marker, and 50 ("typical pair") as a tick.
 * Hidden from assistive tech: the same facts are in the text next to it.
 */
export function ScoreGauge({ s, className }: { s: PublicScore | null; className?: string }) {
  if (!s || !s.numeric) return null;
  return (
    <div aria-hidden className={cn('relative mb-6 h-8 w-full', className)}>
      <div className="absolute inset-x-0 top-3 h-2 rounded-[4px] bg-tint" />
      <div className="absolute top-3 h-2 rounded-[4px] bg-[color-mix(in_srgb,var(--accent)_25%,transparent)]" style={{ left: `${s.lo}%`, width: `${Math.max(1, s.hi - s.lo)}%` }} />
      <div className="absolute top-1 h-6 w-px bg-ctl" style={{ left: '50%' }} />
      <div className="absolute top-1.5 size-5 -translate-x-1/2 rounded-full border-[3px] border-page bg-action" style={{ left: `${s.score}%` }} />
      <span className="absolute top-8 left-0 text-[12px] text-muted">0</span>
      <span className="absolute top-8 right-0 text-[12px] text-muted">100</span>
      <span className="absolute top-8 -translate-x-1/2 text-[12px] font-semibold text-muted" style={{ left: '50%' }}>
        50 · Typical pair
      </span>
    </div>
  );
}

/** Four dots for a fit state (template §4 "Fit states"), plus the label in text. */
export function FitDots({ state, label }: { state: string; label: string }) {
  const n = { ALIGNED: 4, CLOSE: 3, DIFFERENT: 2, FAR: 1 }[state];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      {n !== undefined && (
        <span aria-hidden className="inline-flex gap-0.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn('size-2 rounded-full', i < n ? 'bg-action' : 'border border-ctl')} />
          ))}
        </span>
      )}
      <span className="text-label font-semibold">{label}</span>
    </span>
  );
}

export function Pill({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'strong' }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-small font-semibold', tone === 'strong' ? 'bg-action text-on-action' : 'bg-tint text-fg')}>
      {children}
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="ui-label mb-0">{children}</p>;
}
