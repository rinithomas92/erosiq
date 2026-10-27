import type { ReactNode } from 'react';
import { t } from '@erosiq/content';
import type { PartnerNeedsRow, PersonScores } from '@/server/loaders/couple-report';
import { cn } from '@/lib/utils';

// Chips and lists. Each state has a shape and a word as well as a tone, so colour never carries meaning alone.

type ShapeKind = 'circle' | 'ring' | 'triangle' | 'square' | 'dash' | 'diamond';
const SHAPE: Record<ShapeKind, ReactNode> = {
  circle: <circle cx="7" cy="7" r="5" fill="currentColor" />,
  ring: <circle cx="7" cy="7" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />,
  triangle: <polygon points="7,1.5 13,12 1,12" fill="currentColor" />,
  square: <rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" />,
  dash: <rect x="1.5" y="6" width="11" height="2.2" rx="1" fill="currentColor" />,
  diamond: <polygon points="7,1 13,7 7,13 1,7" fill="currentColor" />,
};

export function StatusChip({ shape, children, strong, className }: { shape: ShapeKind; children: ReactNode; strong?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-small font-semibold', strong ? 'bg-action text-on-action' : 'bg-tint text-fg', className)}>
      <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" className="shrink-0">
        {SHAPE[shape]}
      </svg>
      {children}
    </span>
  );
}

const PN_SHAPE: Record<PartnerNeedsRow['state'], ShapeKind> = { MET: 'circle', PARTLY: 'diamond', NOT_MET: 'ring', NO_EVIDENCE: 'dash' };
const BOUNDARY_SHAPE: Record<PersonScores['constraints'][number]['state'], ShapeKind> = { CLEAR: 'circle', DISCUSS: 'diamond', SOFT: 'square', HARD: 'triangle' };

export function PartnerNeedsChecklist({ rows, label }: { rows: PartnerNeedsRow[]; label: (row: number) => string }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.row} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
          <span className="min-w-0 flex-1 basis-[14rem]">{label(r.row)}</span>
          <StatusChip shape={PN_SHAPE[r.state]} strong={r.state === 'MET'}>
            {t(`STATE.${r.state}`)}
          </StatusChip>
        </li>
      ))}
    </ul>
  );
}

export function BoundaryList({ rows, label }: { rows: PersonScores['constraints']; label: (row: string) => string }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((c, i) => (
        <li key={`${c.row}-${i}`} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-panel border p-4', c.state === 'HARD' ? 'border-2 border-action bg-tint' : 'border-line bg-surface')}>
          <span className="min-w-0 flex-1 basis-[14rem] font-semibold">{label(c.row)}</span>
          <StatusChip shape={BOUNDARY_SHAPE[c.state]} strong={c.state === 'HARD'}>
            {t(`STATE.${c.state}`)}
          </StatusChip>
        </li>
      ))}
    </ul>
  );
}
