import { PAIR_BANDS, NOT_ENOUGH_ANSWERS, bandRangeLabel, type ConfidenceGrade, type PairBand } from '@erosiq/content';
import { cn } from '@/lib/utils';

/**
 * Band meter: three equal outlined segments (Some · Moderate · Strong). The shown band — or a
 * two-band range (Math v4 §5.4) — is filled in Rose and named in words. Never a number or percentage.
 * Bars ease in on mount; reduced motion shows them instantly.
 */
export type BandValue = { lower: PairBand; upper: PairBand } | null;

export function bandText(v: BandValue): string {
  if (!v) return NOT_ENOUGH_ANSWERS;
  return v.lower === v.upper ? v.lower : bandRangeLabel(v.lower, v.upper);
}

export function BandMeter({ value, className, delayMs = 0 }: { value: BandValue; className?: string; delayMs?: number }) {
  const lo = value ? PAIR_BANDS.indexOf(value.lower) : -1;
  const hi = value ? PAIR_BANDS.indexOf(value.upper) : -1;
  return (
    <span aria-hidden className={cn('grid w-full grid-cols-3 gap-1', className)}>
      {PAIR_BANDS.map((b, i) => (
        <span key={b} className={cn('h-2.5 overflow-hidden rounded-full border border-ctl', !value && 'border-dashed')}>
          {i >= lo && i <= hi && (
            <span
              className="block h-full origin-left animate-[bar-in_520ms_var(--ease-out-soft)_both] rounded-full bg-action"
              style={{ animationDelay: `${delayMs + i * 60}ms` }}
            />
          )}
        </span>
      ))}
    </span>
  );
}

/** Confidence marker: three ticks plus the grade in words, so meaning never rests on fill alone. */
export function ConfidenceMarker({ grade }: { grade: ConfidenceGrade }) {
  const n = grade === 'High' ? 3 : grade === 'Medium' ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1.5 text-small text-muted">
      <span aria-hidden className="inline-flex items-end gap-0.5">
        {[1, 2, 3].map((k) => (
          <span key={k} className={cn('w-1 rounded-full border border-muted', k <= n ? 'bg-muted' : 'bg-transparent')} style={{ height: 4 + k * 3 }} />
        ))}
      </span>
      {grade} confidence
    </span>
  );
}
