import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  accent: 'bg-tint border-line',
  good: 'bg-tint border-line',
  neutral: 'border-line',
} as const;

/** A small status pill: 12px, 4px x 10px padding, fully rounded. Always text, never colour alone. */
export function StatusChip({ children, tone = 'neutral', className }: { children: ReactNode; tone?: keyof typeof TONES; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold', TONES[tone], className)}>{children}</span>;
}
