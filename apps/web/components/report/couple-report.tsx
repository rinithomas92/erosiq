import type { ReactNode } from 'react';
import { REPORT_V5, t } from '@erosiq/content';
import type { CoupleArea, CouplePayload, PublicScore } from '@/server/loaders/couple-report';
import { fmtGap, fmtRange, int } from '@/lib/report/fmt';
import { areaName, areaState, bandKind, facetName, mutualityCopy, pickDifferences, pickStrengths, sharedLoops, type AreaKey } from '@/lib/report/derive';
import { cn } from '@/lib/utils';
import { StatusChip } from './chips';
import { Fold } from './fold';
import { shortName } from './visuals/charts';
import { AreaFlower, AreaScene, BridgeArrows, BuildingBlocks, CoverArt, EmptyArt, Explainer, FitDots, PatternLoop, ScoreGauge, ScoreRing, Seesaw, SignalBars, SplitBar } from './visuals';

// The Together part: one report both people read, identical for each. Every chapter has three layers: a picture
// and one sentence (glance), a few short sentences (understand), and a fold with the numbers (dig in).

type Score = PublicScore | null;
const anchor = (a: string) => (REPORT_V5.anchorPhrase as Record<string, string>)[a] ?? a;
const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

function Chapter({ n, title, glance, children }: { n: number; title: string; glance: string; children: ReactNode }) {
  return (
    <section id={`chapter-${n}`} aria-labelledby={`chapter-${n}-title`} data-chapter={n} className="scroll-mt-24 border-t border-line pt-10 first:border-t-0 first:pt-0">
      <div className="flex max-w-[70ch] flex-col gap-3">
        <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">{t('NAV.PROGRESS', { n, total: 9 })}</p>
        <h2 id={`chapter-${n}-title`} className="font-display text-h2 font-normal break-words">
          {title}
        </h2>
        <p className="text-lead text-fg">{glance}</p>
      </div>
      <div className="mt-6 flex flex-col gap-6">{children}</div>
    </section>
  );
}

const Understand = ({ children }: { children: ReactNode }) => <div className="flex max-w-[70ch] flex-col gap-3 text-report text-fg">{children}</div>;

function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-[70ch] items-start gap-3 rounded-panel border-2 border-action bg-tint p-4 text-base">
      <svg aria-hidden width="22" height="22" viewBox="0 0 22 22" className="mt-0.5 shrink-0 text-action">
        <polygon points="11,2 21,19 1,19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <line x1="11" y1="8" x2="11" y2="13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="11" cy="16" r="1.1" fill="currentColor" />
      </svg>
      <div>{children}</div>
    </div>
  );
}

/** "Somewhere between 60 and 76", or "Held at 40" when a cap pins the range to one number. */
const rangeSentence = (s: PublicScore) => (s.lo === s.hi ? t('BIG.RANGE.HELD', { hi: int(s.hi) }) : t('BIG.RANGE', { lo: int(s.lo), hi: int(s.hi) }));
const scoreText = (s: Score) => (s && s.numeric ? `${int(s.score)}` : (s?.band ?? t('SIGNAL.NONE.LABEL')));
const rangeText = (s: Score) => (s && s.numeric ? fmtRange(s.lo, s.hi) : t('BAND.ONLY'));
/** One table cell: the score, with its likely range under it, or the band alone when there is no number. */
function ScoreCell({ s }: { s: Score }) {
  return s && s.numeric ? (
    <>
      <span className="font-semibold">{int(s.score)}</span>
      <span className="block text-muted">{fmtRange(s.lo, s.hi)}</span>
    </>
  ) : (
    <span className="text-muted">{(s?.band ?? t('SIGNAL.NONE.LABEL')).replace(' alignment', '')}</span>
  );
}

function Table({ head, rows, caption }: { head: string[]; rows: ReactNode[][]; caption: string }) {
  return (
    <div>
      <table className="w-full table-fixed text-left text-small tabular [overflow-wrap:anywhere]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-muted">
            {head.map((h) => (
              <th key={h} scope="col" className="py-2 pr-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (j === 0 ? <th key={j} scope="row" className="w-[30%] py-2 pr-2 font-semibold">{c}</th> : <td key={j} className="py-2 pr-2">{c}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CoupleReport({ p, sessionId, date, openFolds }: { p: CouplePayload; sessionId: string; date: string; openFolds?: boolean }) {
  const { A, B } = p.names;
  const sA = shortName(A, 12);
  const sB = shortName(B, 12);
  const names = p.names;
  const kind = bandKind(p.overall);
  const lean = p.balance.gapPoints;
  const loops = sharedLoops(p);
  const strengths = pickStrengths(p);
  const diffs = pickDifferences(p);
  const considerationAreas = p.areas.filter((a) => a.consideration).map((a) => anchor(a.area));
  const petals = p.areas.map((a) => ({ short: t(`AREA.${a.area}.SHORT`), name: areaName(a.area), ab: a.aToB, ba: a.bToA }));
  const sig = p.signature;

  return (
    <div className="flex flex-col gap-14">
      {/* ---------------------------------------------------------------- 0 · cover */}
      <section id="chapter-0" aria-labelledby="cover-title" data-chapter={0} className="scroll-mt-24">
        <div className="flex flex-col items-center gap-5 rounded-card border border-line bg-surface px-5 py-10 text-center">
          <CoverArt a={A} b={B} />
          <h1 id="cover-title" className="font-display text-h1 font-normal break-words [overflow-wrap:anywhere]">
            {t('COVER.TITLE', { a: A, b: B })}
          </h1>
          <p className="font-display text-title text-fg italic">{t('COVER.SUB')}</p>
          <p className="text-small text-muted">
            {t('COVER.DATE', { date })} · {t('COVER.SESSION', { id: sessionId.slice(0, 8).toUpperCase() })}
          </p>
          <p className="max-w-[46ch] text-base text-muted">{t('COVER.NOTE')}</p>
        </div>
      </section>

      {/* ---------------------------------------------------------------- 1 · the big picture */}
      <Chapter n={1} title={t('CH.1.TITLE')} glance={p.overall.numeric ? t('CH.1.GLANCE', { score: int(p.overall.score) }) : t('GATE.NUMBER')}>
        <div className="grid items-center gap-6 md:grid-cols-2">
          <ScoreGauge score={p.overall} />
          <BridgeArrows a={A} b={B} ab={p.aToB} ba={p.bToA} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {p.overall.band && <StatusChip shape="circle">{p.overall.band}</StatusChip>}
          {p.overall.numeric && <span className="text-label font-semibold text-muted">{rangeSentence(p.overall)}</span>}
          <span className="inline-flex items-center gap-2 text-label font-semibold text-muted">
            <SignalBars grade={p.overall.grade} className="!w-7" />
            {t(`SIGNAL.${p.overall.grade ?? 'NONE'}.LABEL`)}
          </span>
        </div>
        <Understand>
          <p>{t(`BIG.BAND.${kind}`)}</p>
          {p.capped ? (
            <p>{t('BIG.AVERAGE.CAPPED')}</p>
          ) : p.aToB.numeric && p.bToA.numeric && p.overall.numeric ? (
            <p>{t('BIG.AVERAGE', { score: int(p.overall.score), ab: int(p.aToB.score), ba: int(p.bToA.score) })}</p>
          ) : null}
          <p>
            {sig.anchors.length >= 2 ? t('BIG.SIGNATURE', { x: anchor(sig.anchors[0]!), y: anchor(sig.anchors[1]!) }) : t('BIG.SIGNATURE.NONE')}{' '}
            {sig.growth ? t('BIG.SIGNATURE.GROWTH', { x: anchor(sig.growth) }) : ''}
          </p>
        </Understand>
        {p.capped && <Callout>{t('BIG.CAPPED')}.</Callout>}
        {considerationAreas.length > 0 && <Callout>{t('BIG.CONSIDERATION', { areas: list(considerationAreas) })}</Callout>}
        <Fold summary={t('FOLD.SHOW')} open={openFolds}>
          <Table
            caption={t('CH.1.TITLE')}
            head={['', 'Score', 'Likely range', 'How sure we are']}
            rows={[
              [t('BIG.ARROW.AB', { a: sA, b: sB }), scoreText(p.aToB), rangeText(p.aToB), t(`SIGNAL.${p.aToB.grade ?? 'NONE'}.LABEL`)],
              [t('BIG.ARROW.BA', { a: sA, b: sB }), scoreText(p.bToA), rangeText(p.bToA), t(`SIGNAL.${p.bToA.grade ?? 'NONE'}.LABEL`)],
              [t('CH.1.TITLE'), scoreText(p.overall), rangeText(p.overall), t(`SIGNAL.${p.overall.grade ?? 'NONE'}.LABEL`)],
            ]}
          />
        </Fold>
      </Chapter>

      {/* ---------------------------------------------------------------- 2 · how to read this */}
      <Chapter n={2} title={t('CH.2.TITLE')} glance={t('CH.2.GLANCE')}>
        <div className="grid gap-4 sm:grid-cols-2">
          {([1, 2, 3, 4] as const).map((n) => (
            <div key={n} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5">
              <Explainer n={n} />
              <h3 className="font-display text-title font-normal">{t(`HOW.${n}.TITLE`)}</h3>
              <p className="text-base text-fg">{t(`HOW.${n}.BODY`)}</p>
            </div>
          ))}
        </div>
      </Chapter>

      {/* ---------------------------------------------------------------- 3 · your six areas */}
      <Chapter n={3} title={t('CH.3.TITLE')} glance={t('CH.3.GLANCE')}>
        <AreaFlower petals={petals} a={A} b={B} />
        <ul className="grid gap-3 sm:grid-cols-2">
          {p.areas.map((a) => {
            const m = mutualityCopy(a, names);
            return (
              <li key={a.area} className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-4">
                <span className="font-semibold break-words">{areaName(a.area)}</span>
                {m ? (
                  <StatusChip shape={a.mutuality === 'EVEN' ? 'circle' : 'diamond'} className="self-start text-left break-words">
                    {m.label}
                  </StatusChip>
                ) : (
                  <span className="text-small text-muted">{t('GATE.NOT_ENOUGH')}</span>
                )}
              </li>
            );
          })}
        </ul>
        <Understand>
          <p>{t('AREAS.UNDERSTAND', { a: A, b: B })}</p>
        </Understand>
        <Fold summary={t('FOLD.SHOW')} open={openFolds}>
          <Table
            caption={t('CH.3.TITLE')}
            head={['Area', `${sA} → ${sB}`, `${sB} → ${sA}`, 'Together']}
            rows={p.areas.map((a) => [areaName(a.area), <ScoreCell key="ab" s={a.aToB} />, <ScoreCell key="ba" s={a.bToA} />, <ScoreCell key="t" s={a.together} />])}
          />
        </Fold>
      </Chapter>

      {/* ---------------------------------------------------------------- 4 · where you two click */}
      <Chapter n={4} title={t('CH.4.TITLE')} glance={t('CH.4.GLANCE')}>
        {strengths.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-panel border border-line bg-surface p-6 text-center">
            <EmptyArt />
            <p>{t('STRENGTH.EMPTY')}</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {strengths.map((s) => {
                            const who = s.who ? names[s.who] : '';
              return (
                <article key={`${s.area}-${s.facet}-${s.kind}-${s.who ?? ''}`} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5">
                  <AreaScene area={s.area} state="IN_SYNC" />
                  <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">{areaName(s.area)}</p>
                  <p className="text-base font-semibold break-words">{s.kind === 'shared' ? t('STRENGTH.TITLE', { facet: facetName(s.facet).toLowerCase() }) : t('STRENGTH.BRING', { x: who, facet: facetName(s.facet).toLowerCase() })}</p>
                  {s.kind === 'shared' && (
                    <span className="inline-flex items-center gap-2 text-label font-semibold">
                      <FitDots state="ALIGNED" facet={facetName(s.facet)} />
                      {t('FIT.ALIGNED.LABEL')}
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </Chapter>

      {/* ---------------------------------------------------------------- 5 · where you are different */}
      <Chapter n={5} title={t('CH.5.TITLE')} glance={t('CH.5.GLANCE')}>
        {diffs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-panel border border-line bg-surface p-6 text-center">
            <EmptyArt />
            <p>{t('DIFF.EMPTY')}</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {diffs.map((d) => {
              const state = d.state as 'CLOSE' | 'DIFFERENT' | 'FAR';
              return (
                <article key={`${d.area}-${d.facet}`} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5">
                  <AreaScene area={d.area} state={state === 'CLOSE' ? 'CLOSE' : state === 'DIFFERENT' ? 'DIFFERENT' : 'FAR'} />
                  <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">{areaName(d.area)}</p>
                  <p className="text-base font-semibold break-words">{t(`DIFF.${state}.TITLE`, { facet: facetName(d.facet) })}</p>
                  <p className="text-base text-fg">{t(`FIT.${state}.SHARED`, { a: A, b: B })}</p>
                  <FitDots state={state} facet={facetName(d.facet)} />
                  <p className="text-small text-muted">{t('DIFF.GOOD')}</p>
                </article>
              );
            })}
          </div>
        )}
        {loops.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {loops.map((l) => (
              <div key={l.id} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5">
                <h3 className="font-display text-title font-normal">{t(`LOOP.${l.id}.TITLE`)}</h3>
                <p className="text-base text-muted">{t(`LOOP.${l.id}.LEAD`, { a: A, b: B })}</p>
                <PatternLoop id={l.id} a={A} b={B} />
              </div>
            ))}
          </div>
        )}
      </Chapter>

      {/* ---------------------------------------------------------------- 6 · area by area */}
      <Chapter n={6} title={t('CH.6.TITLE')} glance={t('CH.6.GLANCE')}>
        <p className="max-w-[70ch] text-small text-muted">{t('AREA.ORDER.NOTE')}</p>
        <div className="flex flex-col gap-10">
          {p.areas.map((a) => (
            <AreaDeepDive key={a.area} a={a} names={names} openFolds={openFolds} />
          ))}
        </div>
      </Chapter>

      {/* ---------------------------------------------------------------- 7 · what you each look for */}
      <Chapter n={7} title={t('CH.7.TITLE')} glance={t('CH.7.GLANCE')}>
        <div className="grid gap-4 sm:grid-cols-2">
          {([
            ['AB', p.partnerNeeds.aToB],
            ['BA', p.partnerNeeds.bToA],
          ] as const).map(([k, s]) => (
            <div key={k} className="flex flex-col items-center gap-3 rounded-panel border border-line bg-surface p-5 text-center">
              <ScoreRing score={s} label={t(`PN.${k}`, { a: A, b: B })} className="max-w-[140px]" />
              <p className="text-base font-semibold break-words">{t(`PN.${k}`, { a: A, b: B })}</p>
              {s && !s.numeric && <p className="text-small text-muted">{t('GATE.NUMBER')}</p>}
              {s && s.numeric && <p className="text-small text-muted">{rangeSentence(s)}</p>}
              {!s && <p className="text-small text-muted">{t('GATE.NOT_ENOUGH')}</p>}
            </div>
          ))}
        </div>
        <Understand>
          <p>{t('PN.UNDERSTAND')}</p>
        </Understand>
      </Chapter>

      {/* ---------------------------------------------------------------- 8 · the balance */}
      <Chapter n={8} title={t('CH.8.TITLE')} glance={t('CH.8.GLANCE')}>
        <Seesaw a={A} b={B} gapPoints={lean} />
        <Understand>
          <p>
            {p.balance.band === 'BALANCED'
              ? t('BAL.BALANCED')
              : t(p.balance.band === 'NOTABLY_UNEVEN' ? 'BAL.NOTABLY' : 'BAL.SOMEWHAT', lean >= 0 ? { x: A, y: B } : { x: B, y: A })}
          </p>
          <p>{t('BAL.GAP', { points: fmtGap(lean) })}</p>
          {p.balance.split && <p>{t(`BAL.SPLIT.${p.balance.split}`)}</p>}
          <p>{t('BAL.UNDERSTAND')}</p>
        </Understand>
      </Chapter>

      {/* ---------------------------------------------------------------- 9 · how sure we are */}
      <Chapter n={9} title={t('CH.9.TITLE')} glance={t('CH.9.GLANCE')}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {p.areas.map((a) => (
            <li key={a.area} className="flex items-center justify-between gap-3 rounded-panel border border-line bg-surface p-4">
              <span className="font-semibold break-words">{areaName(a.area)}</span>
              <span className="inline-flex shrink-0 items-center gap-2 text-label font-semibold">
                <SignalBars grade={a.grade} className="!w-7" />
                {t(`SIGNAL.${a.grade ?? 'NONE'}.LABEL`)}
              </span>
            </li>
          ))}
        </ul>
        <Understand>
          <p>{t('SURE.UNDERSTAND')}</p>
        </Understand>
        <Fold summary={t('FOLD.METHOD.SHOW')} open={openFolds}>
          <p className="text-base">{t('METHOD.BUILD')}</p>
          <BuildingBlocks items={p.areas.map((a) => ({ label: t(`AREA.${a.area}.SHORT`), value: a.together && a.together.numeric ? a.together.score : null }))} />
          <ul className="flex list-disc flex-col gap-1 pl-5 text-base text-fg">
            <li>{t('METHOD.NOTE.TYPICAL')}</li>
            <li>{t('METHOD.NOTE.RANGE')}</li>
            <li>{t('METHOD.NOTE.GATE')}</li>
          </ul>
          <p className="text-small text-muted">{t('METHOD.VERSIONS', { scoring: p.versions.scoring, questionnaire: p.versions.questionnaire, norms: p.versions.norms, template: 'couple-2' })}</p>
        </Fold>
        <p className={cn('max-w-[70ch] rounded-panel border border-line bg-tint p-4 text-base')}>{t('NOTICE.PREDICTION')}</p>
      </Chapter>
    </div>
  );
}

function AreaDeepDive({ a, names, openFolds }: { a: CoupleArea; names: { A: string; B: string }; openFolds?: boolean }) {
  const { A, B } = names;
  const m = mutualityCopy(a, names);
  const state = areaState(a);
  const name = areaName(a.area as AreaKey);
  const gate = a.together ? !a.together.numeric : true;
  return (
    <article id={`area-${a.area}`} className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5 sm:p-7" aria-labelledby={`area-${a.area}-title`}>
      <header className="flex flex-col gap-1">
        <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">#{a.order}</p>
        <h3 id={`area-${a.area}-title`} className="font-display text-h3 font-normal break-words">
          {name}
        </h3>
        <p className="max-w-[70ch] text-base text-muted">{t(`AREA.${a.area}.SCOPE`)}</p>
      </header>
      <div className="grid items-center gap-5 md:grid-cols-2">
        <AreaScene area={a.area} state={state} />
        <div className="flex flex-col gap-4">
          <SplitBar area={name} a={A} b={B} ab={a.aToB} ba={a.bToA} together={a.together} />
          <div className="flex flex-wrap items-center gap-3">
            {m && <StatusChip shape={a.mutuality === 'EVEN' ? 'circle' : 'diamond'} className="break-words">{m.label}</StatusChip>}
            <span className="inline-flex items-center gap-2 text-label font-semibold text-muted">
              <SignalBars grade={a.grade} className="!w-7" />
              {t(`SIGNAL.${a.grade ?? 'NONE'}.LABEL`)}
            </span>
          </div>
          {gate && <p className="text-base text-muted">{a.band ? `${a.band}. ` : ''}{t('GATE.AREA')}</p>}
          {m && <p className="text-base text-fg">{m.line}</p>}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(['A', 'B'] as const).map((who) => {
          const lvl = a.met[who];
          const br = a.brings[who];
          if (!lvl && br.length === 0) return null;
          return (
            <div key={who} className="flex flex-col gap-2">
              {lvl && <p className="text-base text-fg">{t(`AGG.${lvl}.NAMED`, { x: names[who] })}</p>}
              {br.map((x) => (
                <p key={x.facet} className="text-base text-fg">{t(`LEV.${x.state}.NAMED`, { x: names[who], facet: facetName(x.facet).toLowerCase() })}</p>
              ))}
            </div>
          );
        })}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-label font-semibold">{t('AREA.PATTERNS.LABEL')}</p>
        {a.patterns.length === 0 ? (
          <p className="text-base text-muted">{t('AREA.NOPATTERNS')}</p>
        ) : (
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {a.patterns.map((x) => (
              <li key={x.facet} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-1.5 text-base">
                <span className="break-words">{facetName(x.facet)}</span>
                {x.state === 'ALIGNED' || x.state === 'CLOSE' || x.state === 'DIFFERENT' || x.state === 'FAR' ? (
                  <span className="inline-flex items-center gap-2 text-label font-semibold">
                    <FitDots state={x.state} facet={facetName(x.facet)} />
                    {t(`FIT.${x.state}.LABEL`)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      {a.consideration && <p className="rounded-panel border-2 border-action bg-tint p-3 text-base">{t('AREA.CONSIDERATION')}</p>}
      <Fold summary={t('FOLD.SHOW')} open={openFolds}>
        <Table
          caption={name}
          head={['', 'Score', 'Likely range']}
          rows={[
            [`${shortName(A, 12)} → ${shortName(B, 12)}`, scoreText(a.aToB), rangeText(a.aToB)],
            [`${shortName(B, 12)} → ${shortName(A, 12)}`, scoreText(a.bToA), rangeText(a.bToA)],
            ['Together', scoreText(a.together), rangeText(a.together)],
          ]}
        />
        {a.gapPoints !== null && <p className="text-small text-muted">{t('BAL.GAP', { points: fmtGap(a.gapPoints) })}</p>}
      </Fold>
    </article>
  );
}
