'use client';

import { cn } from '@/lib/utils';
import { Segmented } from './segmented';

type Opt = { code: string; label: string };

/** Importance (Branding: "Importance"): five-step segmented control; ties allowed across rows. */
export function ImportanceControl(props: { rowLabel: string; options: readonly Opt[]; value: string | undefined; onChange: (code: string) => void }) {
  return <RatedRow {...props} />;
}

/**
 * Boundary severity (Branding: "Boundaries"; item 12.7). Four levels as words; only the last is a hard
 * boundary. Labels come from the item bank, not the wireframe (docs/decisions.md D-005).
 */
export function BoundaryLevels(props: { rowLabel: string; options: readonly Opt[]; value: string | undefined; onChange: (code: string) => void }) {
  return <RatedRow {...props} wide />;
}

function RatedRow({
  rowLabel,
  options,
  value,
  onChange,
  wide,
}: {
  rowLabel: string;
  options: readonly Opt[];
  value: string | undefined;
  onChange: (code: string) => void;
  wide?: boolean;
}) {
  return (
    <div className={cn('flex flex-col gap-3 border-b border-line py-4 last:border-0', wide && 'lg:flex-row lg:items-center lg:justify-between lg:gap-6')}>
      <p className={cn('font-semibold text-fg', wide && 'lg:w-56 lg:shrink-0')}>{rowLabel}</p>
      <Segmented label={rowLabel} options={options} value={value} onChange={onChange} className={wide ? 'lg:max-w-[520px]' : undefined} />
    </div>
  );
}
