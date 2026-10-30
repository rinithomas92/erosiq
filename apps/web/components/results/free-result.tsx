import type { ReactNode } from 'react';
import Link from 'next/link';
import { Lock, TriangleAlert } from 'lucide-react';
import { DIMENSIONS, fillCopy, REPORT_V5 } from '@erosiq/content';
import type { FreeResult as Free } from '@/server/loaders/report';
import { Button } from '@/components/ui/button';
import { MomentPage, PairBanner } from '@/components/theme/theme-slots';
import { ResultsReveal } from './results-reveal';
import { StatusChip } from '@/components/ui/status-chip';
import { Eyebrow, rangeText, ScoreGauge, ScoreValue } from './score-parts';

const DIM_NAME: Record<string, string> = { ...Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.name])), PN: 'What you each look for in a partner' };
const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Which fixed MAP.BAND block explains this score (template §1, `[[MAP.BAND.{band}]]`). */
export function bandKey(f: Free): keyof typeof REPORT_V5.map.band {
  if (!f.overall.numeric) return 'BAND_ONLY';
  const b = f.overall.band ?? '';
  if (b.includes(' to ')) return 'RANGE';
  return b.startsWith('Strong') ? 'STRONG' : b.startsWith('Some') ? 'SOME' : 'MODERATE';
}

/**
 * Step 1 · Free result (template §1; Math v5 Layer 6.9): the same screen for both people. One Index with its
 * band, likely range and confidence, a flag if a consideration exists, and three paragraphs of fixed copy
 * keyed on the band and the signature. No area scores here.
 */
export function FreeResultView({ free, me, them, sessionId, unlocked, date, billCard, stepper }: { free: Free; me: string; them: string; sessionId: string; unlocked: boolean; date: string; billCard?: ReactNode; stepper?: ReactNode }) {
  const m = REPORT_V5.map;
  const o = free.overall;
  const anchors = free.anchors.map((a) => REPORT_V5.anchorPhrase[a as keyof typeof REPORT_V5.anchorPhrase]);
  const paragraphs = [
    fillCopy(m.band[bandKey(free)], { score: o.score }),
    anchors.length >= 2 ? fillCopy(m.signature, { a: anchors[0]!, b: anchors[1]! }) : m.signatureGeneric,
    fillCopy(m.reportShows, { them }),
  ];
  const areas = free.considerationDims.map((d) => DIM_NAME[d] ?? d);

  return (
    <div className="flex flex-col gap-7">
      <MomentPage />
      <PairBanner />
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <ResultsReveal sessionId={sessionId} />
          <div className="flex flex-col">
            <Eyebrow>
              {me} &amp; {them} · Compatibility Map · {date}
            </Eyebrow>
            <h1 className="font-display text-h1 font-normal">Your results are ready</h1>
          </div>
        </div>
      </div>
      {stepper}

      <div className="flex flex-wrap items-start gap-7">
        <div className="flex min-w-0 flex-[999_1_540px] flex-col gap-6">
          <section aria-labelledby="ci" className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-2">
                <h2 id="ci" className="text-small font-bold ui-label">
                  Compatibility Index
                </h2>
                <ScoreValue s={o} size="xl" />
              </div>
              <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-label">
                <dt className="text-muted">Band</dt>
                <dd className="flex flex-wrap gap-1.5 font-semibold">
                  {(o.band ?? '').includes(' to ') ? (
                    <>
                      {(o.band ?? '').replace(/ alignment$/, '').split(' to ').map((b) => (
                        <StatusChip key={b}>{b}</StatusChip>
                      ))}
                    </>
                  ) : (
                    o.band
                  )}
                </dd>
                {rangeText(o) && (
                  <>
                    <dt className="text-muted">Likely range</dt>
                    <dd className="font-semibold tabular">
                      {o.lo}–{o.hi}
                    </dd>
                  </>
                )}
                <dt className="text-muted">Confidence</dt>
                <dd className="font-semibold">
                  {o.grade ?? 'Low'}
                  {(o.grade ?? 'Low') === 'Low' && <span className="block text-[13px] font-normal text-muted">A few areas have fewer answers</span>}
                </dd>
              </dl>
            </div>
            <ScoreGauge s={o} className="mb-3" />
            {o.capped && (
              <p className="flex gap-2 text-label font-semibold">
                <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {m.capped}
              </p>
            )}
            <p className="text-small text-muted">{m.what50}</p>
          </section>

          {free.hasConsideration && (
            <section aria-label="Consideration" className="flex gap-3 rounded-panel border-2 border-action bg-tint p-5">
              <TriangleAlert aria-hidden className="mt-0.5 size-6 shrink-0" strokeWidth={1.8} />
              <p>{fillCopy(m.consideration, { areas: list(areas) || 'one area' })}</p>
            </section>
          )}

          <section aria-labelledby="what" className="flex flex-col gap-3">
            <h2 id="what" className="font-display text-title font-medium">
              What this means
            </h2>
            {paragraphs.map((p) => (
              <p key={p} className="max-w-[640px] text-[17px]">
                {p}
              </p>
            ))}
          </section>
        </div>

        {billCard ?? <aside aria-labelledby="unlock" className="sticky top-24 flex min-w-0 flex-[1_1_320px] flex-col gap-4 self-start rounded-card border-2 border-premium bg-surface p-6 sm:p-7">
          <h2 id="unlock" className="font-display text-title font-medium">
            {unlocked ? 'Your detailed reports are ready' : 'Unlock your detailed reports'}
          </h2>
          <p className="text-label text-muted">One payment by either of you unlocks both reports.</p>
          <ul className="flex flex-col gap-2.5">
            {[`How well ${them} fits what you’re looking for`, `How well you fit what ${them} is looking for`, 'Six areas, scored both ways', 'What drives every score, point by point', 'Your must-haves, checked'].map((x) => (
              <li key={x} className="flex gap-2.5 text-label">
                <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
                {x}
              </li>
            ))}
          </ul>
          <Button asChild>
            <Link href={unlocked ? `/c/${sessionId}/report` : `/c/${sessionId}/unlock`}>{unlocked ? 'Read your report' : 'See what’s in the reports'}</Link>
          </Button>
          <p className="text-small text-muted">You read one report together; each of you also gets a private tab. Neither shows the other’s answers.</p>
        </aside>}
      </div>

      <p className="text-small text-muted">{m.notPrediction}</p>
    </div>
  );
}
