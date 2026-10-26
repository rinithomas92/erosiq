import type { ReactNode } from 'react';
import { t } from '@erosiq/content';
import type { PrivatePayload } from '@/server/loaders/couple-report';
import { fmtPoints, int } from '@/lib/report/fmt';
import { areaName, facetName, privateLoops, type AreaKey } from '@/lib/report/derive';
import { BoundaryList, PartnerNeedsChecklist } from './chips';
import { Fold } from './fold';
import { EmptyArt, FitDots, PatternLoop, PriorityMap2x2, Waterfall } from './visuals';

// The Just for you tab: four cards in the same order for everyone, each always present, with a friendly empty
// state when there is nothing to show. Then the full facet table for your own direction, folded.

const CODE: Record<string, string> = { INT: 'IN', PSY: 'PS', AFF: 'AF', CON: 'CO', VAL: 'VA', SPI: 'SP', PN: 'PN' };
const AREAS: AreaKey[] = ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI'];

function Card({ id, title, glance, children }: { id: string; title: string; glance: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:p-7">
      <header className="flex flex-col gap-1">
        <h3 id={`${id}-title`} className="font-display text-h3 font-normal">
          {title}
        </h3>
        <p className="text-base text-muted">{glance}</p>
      </header>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-panel bg-tint p-6 text-center">
      <EmptyArt />
      <p className="max-w-[46ch] text-base">{children}</p>
    </div>
  );
}

export function PrivateTab({
  p,
  partner,
  rowLabels,
  openFolds,
}: {
  p: PrivatePayload;
  partner: string;
  rowLabels: { pn: Record<string, string>; boundary: Record<string, string> };
  openFolds?: boolean;
}) {
  const items = (Object.entries(p.priorities) as [string, PrivatePayload['priorities'][keyof PrivatePayload['priorities']]][])
    .filter(([, v]) => v.quadrant)
    .map(([k, v]) => ({ code: CODE[k]!, key: k, quadrant: v.quadrant! }));
  const rows = p.partnerNeeds.rows;
  const metCount = rows.filter((r) => r.state === 'MET').length;
  const loops = privateLoops(p);
  const pnLabel = (n: number) => rowLabels.pn[String(n)] ?? `Quality ${n}`;
  const bLabel = (r: string) => (r === 'custom' ? 'One of your own questions' : (rowLabels.boundary[r] ?? r));

  return (
    <div className="flex flex-col gap-8">
      <p className="inline-flex max-w-[70ch] items-start gap-2 text-base text-muted">
        <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" className="mt-0.5 shrink-0">
          <rect x="3" y="8" width="12" height="8" rx="2" fill="currentColor" />
          <path d="M6 8V6a3 3 0 016 0v2" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        {t('PRIV.INTRO')}
      </p>

      <Card id="priv-priorities" title={t('PRIV.PRIORITIES.TITLE')} glance={t('PRIV.PRIORITIES.GLANCE')}>
        {items.length === 0 ? (
          <Empty>{t('PRIV.PRIORITIES.EMPTY')}</Empty>
        ) : (
          <div className="grid items-center gap-6 md:grid-cols-2">
            <PriorityMap2x2 items={items} label={t('PRIV.PRIORITIES.TITLE')} />
            <ul className="flex flex-col gap-2">
              {(['HIGH_HIGH', 'HIGH_LOW', 'LOW_HIGH', 'LOW_LOW'] as const).map((q) => {
                const inQ = items.filter((i) => i.quadrant === q);
                return inQ.length ? (
                  <li key={q} className="flex flex-col gap-0.5">
                    <span className="text-label font-semibold">{t(`QUAD.${q}`)}</span>
                    <span className="text-base text-muted">{inQ.map((i) => `${i.code} ${areaName(i.key as AreaKey | 'PN')}`).join(' · ')}</span>
                  </li>
                ) : null;
              })}
            </ul>
          </div>
        )}
        <p className="max-w-[70ch] text-small text-muted">{t('PRIV.PRIORITIES.UNDERSTAND')}</p>
      </Card>

      <Card id="priv-musthaves" title={t('PRIV.MUSTHAVES.TITLE')} glance={t('PRIV.MUSTHAVES.GLANCE')}>
        {rows.length === 0 ? (
          <Empty>{t('PRIV.MUSTHAVES.EMPTY')}</Empty>
        ) : (
          <>
            <p className="text-lead font-semibold">{t('PRIV.MUSTHAVES.COUNT', { n: metCount, total: rows.length })}</p>
            <PartnerNeedsChecklist rows={rows} label={pnLabel} />
          </>
        )}
        {p.partnerNeeds.customMet.total > 0 && <p className="text-base text-fg">{t('PRIV.MUSTHAVES.CUSTOM', { n: p.partnerNeeds.customMet.met, total: p.partnerNeeds.customMet.total })}</p>}
      </Card>

      <Card id="priv-boundaries" title={t('PRIV.BOUNDARIES.TITLE')} glance={t('PRIV.BOUNDARIES.GLANCE')}>
        {p.boundaries.rows.length === 0 ? <Empty>{t('PRIV.BOUNDARIES.EMPTY')}</Empty> : <BoundaryList rows={p.boundaries.rows} label={bLabel} />}
        <p className="max-w-[70ch] text-small text-muted">{t('PRIV.BOUNDARIES.UNDERSTAND')}</p>
      </Card>

      <Card id="priv-select" title={t('PRIV.SELECT.TITLE')} glance={t('PRIV.SELECT.GLANCE')}>
        {p.selectivity.percentile === null ? <Empty>{t('PRIV.SELECT.EMPTY')}</Empty> : <p className="text-lead">{t('PRIV.SELECT.LINE', { n: int(p.selectivity.percentile) })}</p>}
      </Card>

      {loops.length > 0 && (
        <section className="flex flex-col gap-4" aria-label={t('PRIV.LOOP.TITLE')}>
          <h3 className="font-display text-h3 font-normal">{t('PRIV.LOOP.TITLE')}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {loops.map((l) => (
              <div key={l.id} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5">
                <h4 className="font-display text-title font-normal">{t(`LOOP.${l.id}.TITLE`)}</h4>
                <p className="text-base text-muted">{t(`LOOP.${l.id}.LEAD`, { a: '', b: partner })}</p>
                <PatternLoop id={l.id} a="" b={partner} />
              </div>
            ))}
          </div>
        </section>
      )}

      <Fold summary={t('PRIV.TABLE.TITLE')} open={openFolds}>
        <p className="text-small text-muted">{t('PRIV.TABLE.HELP')}</p>
        <Waterfall
          base={p.waterfall.base}
          total={p.waterfall.total}
          steps={p.waterfall.steps.map((s) => ({ label: t(`AREA.${s.component}.SHORT`), points: s.points }))}
        />
        {AREAS.concat([]).map((k) => {
          const fs = p.facets.filter((f) => f.dimension === k);
          const brings = p.partnerBrings.find((b) => b.dimension === k);
          if (!fs.length && !brings) return null;
          return (
            <div key={k} className="flex flex-col gap-1">
              <h4 className="text-label font-semibold">{areaName(k)}</h4>
              <ul className="flex flex-col">
                {fs.map((f) => (
                  <li key={f.facet} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line py-2 text-base">
                    <span className="min-w-0 flex-1 basis-[11rem] font-semibold break-words">{facetName(f.facet)}</span>
                    {f.state === 'ALIGNED' || f.state === 'CLOSE' || f.state === 'DIFFERENT' || f.state === 'FAR' ? (
                      <span className="inline-flex items-center gap-2 text-label font-semibold whitespace-nowrap">
                        <FitDots state={f.state} facet={facetName(f.facet)} />
                        {t(`FIT.${f.state}.LABEL`)}
                      </span>
                    ) : null}
                    <span className="text-small whitespace-nowrap tabular text-muted">
                      {fmtPoints(f.points)} {t('PRIV.TABLE.POINTS')} · {t('PRIV.TABLE.ROOM', { n: fmtPoints(f.leverage).replace('+', '') })}
                    </span>
                  </li>
                ))}
                {brings && (
                  <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line py-2 text-base">
                    <span className="min-w-0 flex-1 basis-[11rem] font-semibold break-words">{t('PRIV.TABLE.BRINGS', { x: partner })}</span>
                    <span className="text-small whitespace-nowrap tabular text-muted">
                      {fmtPoints(brings.points)} {t('PRIV.TABLE.POINTS')} · {t('PRIV.TABLE.ROOM', { n: fmtPoints(brings.leverage).replace('+', '') })}
                    </span>
                  </li>
                )}
              </ul>
            </div>
          );
        })}
        {p.lessDeveloped.length > 0 && (
          <div className="flex flex-col gap-1">
            <h4 className="text-label font-semibold">{t('PRIV.TABLE.LESS')}</h4>
            <ul className="flex flex-col gap-1 text-base">
              {p.lessDeveloped.map((x) => (
                <li key={x.facet}>{t('PRIV.TABLE.LESS.LINE', { facet: facetName(x.facet).toLowerCase() })}</li>
              ))}
            </ul>
          </div>
        )}
      </Fold>

      <aside aria-labelledby="safety-note-title" className="flex flex-col gap-2 rounded-panel border border-line bg-tint p-5">
        <h3 id="safety-note-title" className="font-display text-title font-normal">
          {t('SAFETY.NOTE.TITLE')}
        </h3>
        <p className="text-base">{t('SAFETY.NOTE')}</p>
      </aside>
    </div>
  );
}
