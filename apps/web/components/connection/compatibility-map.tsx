'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MAP_COPY } from '@erosiq/content';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MapView } from '@/server/loaders/connections';
import { BandMeter, bandText, ConfidenceMarker } from './band-meter';
import { ConsiderationPanel } from './consideration-panel';

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/**
 * 21 · Compatibility Map (wireframe 21): one pair band (or a two-band range), six dimension bands with
 * confidence, balance, and a separate panel saying a consideration exists — never what it is or who raised
 * it. Bands only: no number or percentage anywhere (D-001).
 */
export function CompatibilityMap({ map, partnerName, sessionId }: { map: MapView; partnerName: string; sessionId: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const hard = map.considerations.some((c) => c.hard);
  const n = map.considerations.length;
  const c = MAP_COPY.consideration;
  const summary = !map.pair
    ? MAP_COPY.notEnough
    : map.pair.lower !== map.pair.upper
      ? MAP_COPY.pairRange
      : MAP_COPY.pairSummary[map.pair.lower as keyof typeof MAP_COPY.pairSummary];

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-stretch gap-7">
        <section aria-labelledby="overall" className="flex min-w-0 flex-[999_1_520px] flex-col gap-3.5 rounded-card border border-line bg-surface p-6 sm:p-7">
          <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">You &amp; {partnerName} · Compatibility Map</p>
          <h1 id="overall" className="font-display text-h2 font-normal">
            Overall compatibility
          </h1>
          <p className="text-[28px] leading-tight font-semibold">{bandText(map.pair ? { lower: map.pair.lower, upper: map.pair.upper } : null)}</p>
          <BandMeter value={map.pair ? { lower: map.pair.lower, upper: map.pair.upper } : null} className="max-w-[420px]" />
          <p className="text-muted">
            {summary} {MAP_COPY.nonPredictor}
          </p>
          {map.pair?.capped && <p className="text-label">{MAP_COPY.capNote}</p>}
          {map.balance && map.balance in MAP_COPY.balance && (
            <p className="text-label">
              <b>
                {MAP_COPY.balance.title}: {map.balance}.
              </b>{' '}
              <span className="text-muted">{MAP_COPY.balance[map.balance as keyof typeof MAP_COPY.balance]}</span>
            </p>
          )}
          <p className="text-small text-muted">{fill(MAP_COPY.versions, { mine: map.myVersion ?? '–', theirs: map.theirVersion ?? '–', name: partnerName })}</p>
        </section>
        {n > 0 && (
          <ConsiderationPanel
            className="min-w-0 flex-[1_1_340px]"
            title={fill(hard ? (n === 1 ? c.hardTitleOne : c.hardTitleMany) : n === 1 ? c.softTitleOne : c.softTitleMany, { n })}
            footnote={c.footnote}
          >
            <p>{hard ? c.hardText : c.softText}</p>
            <p className="mt-2 text-label">{fill(c.where, { dims: map.considerations.map((x) => x.name).join(', ') })}</p>
          </ConsiderationPanel>
        )}
      </div>

      <section aria-labelledby="six" className="rounded-card border border-line bg-surface px-5 pt-3 pb-2 sm:px-7">
        <h2 id="six" className="px-1 pt-3 font-display text-title font-medium">
          Six dimensions
        </h2>
        <p className="px-1 pb-2 text-label text-muted">Same order, same style for every dimension. Select one to see what it measures.</p>
        <ul>
          {map.dimensions.map((d, i) => {
            const isOpen = open === d.key;
            return (
              <li key={d.key} className="border-b border-line last:border-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`dim-${d.key}`}
                  onClick={() => setOpen(isOpen ? null : d.key)}
                  className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-1 py-4 text-left sm:grid-cols-[auto_minmax(0,1fr)_minmax(140px,220px)_auto]"
                >
                  <span aria-hidden className="grid size-8 place-items-center rounded-full border-[1.5px] border-fg text-small font-bold">
                    {i + 1}
                  </span>
                  <span className="flex flex-col">
                    <b className="text-lg">{d.name}</b>
                    <span className="text-label text-muted">
                      {bandText(d.band)}
                      {d.consideration ? ' · consideration' : ''}
                    </span>
                  </span>
                  <BandMeter value={d.band} delayMs={i * 70} className="col-span-3 row-start-2 sm:col-span-1 sm:row-start-1 sm:col-start-3" />
                  <ChevronDown aria-hidden className={cn('size-5 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div id={`dim-${d.key}`} className="flex animate-fade-in flex-col gap-2 px-1 pb-5 sm:pl-13">
                    <p>
                      <b>What it measures:</b> {d.measures}
                    </p>
                    {d.band ? d.confidence && <ConfidenceMarker grade={d.confidence} /> : <p className="text-muted">{MAP_COPY.notEnough}</p>}
                    <p className="text-small text-muted">{MAP_COPY.confidence}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <p className="text-label text-muted">{MAP_COPY.visibility}</p>

      <section aria-labelledby="up" className="flex flex-wrap items-center justify-between gap-6 rounded-card border-2 border-premium bg-surface p-6 sm:p-7">
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-2">
          <p className="text-small font-bold tracking-[0.08em] text-premium uppercase">{MAP_COPY.upsell.eyebrow}</p>
          <h2 id="up" className="font-display text-h2 font-normal">
            {MAP_COPY.upsell.title}
          </h2>
          <p className="text-muted">{MAP_COPY.upsell.text}</p>
        </div>
        <Button asChild variant="premium">
          <Link href={`/c/${sessionId}/unlock`}>{MAP_COPY.upsell.cta}</Link>
        </Button>
      </section>
    </div>
  );
}
