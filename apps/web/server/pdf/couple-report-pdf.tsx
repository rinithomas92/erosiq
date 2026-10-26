import 'server-only';
import type { ReactNode } from 'react';
import { Document, Link, Page, View } from '@react-pdf/renderer';
import { REPORT_V5, t } from '@erosiq/content';
import { areaState, areaName, bandKind, facetName, mutualityCopy, pickDifferences, pickStrengths, sharedLoops } from '@/lib/report/derive';
import { fmtGap, fmtRange, int } from '@/lib/report/fmt';
import { blocksVs50, bridgeScene, fitDotsScene, flowerScene, gaugeScene, patternLoopScene, scoreRingScene, seesawScene, shortName, signalBarsScene, splitBarScene } from '@/components/report/visuals/charts';
import { areaScene, coverScene, emptyScene, explainerScene } from '@/components/report/visuals/illustrations';
import type { CoupleArea, CouplePayload, PublicScore } from '@/server/loaders/couple-report';
import { registerPdfFonts } from './fonts';
import { PdfScene } from './pdf-scene';
import { C, Callout, Chip, Footer, st, T, Table } from './pdf-kit';

// The Together part as a PDF: cover, contents, nine chapters (each on a new page, every fold open), and a last
// page with versions and the non-prediction notice. A4 portrait, light theme, fonts embedded, text selectable.
// Charts and cards never split across pages (wrap={false}). Same copy, same derivations as the screen.

type Score = PublicScore | null;
const anchor = (a: string) => (REPORT_V5.anchorPhrase as Record<string, string>)[a] ?? a;
const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const scoreText = (s: Score) => (s && s.numeric ? `${int(s.score)}` : (s?.band ?? t('SIGNAL.NONE.LABEL')));
const rangeText = (s: Score) => (s && s.numeric ? fmtRange(s.lo, s.hi) : t('BAND.ONLY'));
const rangeSentence = (s: PublicScore) => (s.lo === s.hi ? t('BIG.RANGE.HELD', { hi: int(s.hi) }) : t('BIG.RANGE', { lo: int(s.lo), hi: int(s.hi) }));

function Fig({ scene, width, align = 'center' }: { scene: Parameters<typeof PdfScene>[0]['scene']; width: number; align?: 'center' | 'flex-start' }) {
  return (
    <View wrap={false} style={{ alignItems: align, marginVertical: 6 }}>
      <PdfScene scene={scene} width={width} />
    </View>
  );
}

function Chapter({ n, title, glance, children }: { n: number; title: string; glance: string; children: ReactNode }) {
  return (
    <>
      <View id={`ch${n}`}>
        <T style={st.eyebrow}>{t('NAV.PROGRESS', { n, total: 9 })}</T>
        <T style={st.h2}>{title}</T>
        <T style={st.lead}>{glance}</T>
      </View>
      {children}
    </>
  );
}

const P = ({ children }: { children: string }) => <T style={st.p}>{children}</T>;

function SignalLine({ grade }: { grade: CoupleArea['grade'] }) {
  return (
    <View style={st.row} wrap={false}>
      <PdfScene scene={signalBarsScene(grade)} width={20} />
      <T style={{ fontSize: 9, fontWeight: 600, marginLeft: 6, color: C.muted }}>{t(`SIGNAL.${grade ?? 'NONE'}.LABEL`)}</T>
    </View>
  );
}

function FitLine({ state, facet }: { state: 'ALIGNED' | 'CLOSE' | 'DIFFERENT' | 'FAR'; facet: string }) {
  return (
    <View style={{ ...st.row, justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 3 }} wrap={false}>
      <T style={{ width: '58%', fontSize: 9 }}>{facet}</T>
      <View style={st.row}>
        <PdfScene scene={fitDotsScene(state)} width={36} />
        <T style={{ fontSize: 9, fontWeight: 600, marginLeft: 6 }}>{t(`FIT.${state}.LABEL`)}</T>
      </View>
    </View>
  );
}

export function coupleFileName(p: CouplePayload, sessionId: string): string {
  const clean = (s: string) => s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'Partner';
  return `ErosIQ-${clean(p.names.A)}-and-${clean(p.names.B)}-${sessionId.slice(0, 8).toUpperCase()}`;
}

export function CoupleReportPdf({ p, sessionId, date, generated }: { p: CouplePayload; sessionId: string; date: string; generated: string }) {
  registerPdfFonts();
  const { A, B } = p.names;
  const sA = shortName(A, 14);
  const sB = shortName(B, 14);
  const id = sessionId.slice(0, 8).toUpperCase();
  const footer = `Written for ${A} & ${B} · Session ${id} · ${generated}`;
  const kind = bandKind(p.overall);
  const lean = p.balance.gapPoints;
  const loops = sharedLoops(p);
  const strengths = pickStrengths(p);
  const diffs = pickDifferences(p);
  const considerationAreas = p.areas.filter((a) => a.consideration).map((a) => anchor(a.area));
  const sig = p.signature;
  const chapters = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ n, title: t(`CH.${n}.TITLE` as 'CH.1.TITLE') }));
  const pages: ReactNode[] = [];

  // ---------------------------------------------------------------- cover
  pages.push(
    <Page key="cover" size="A4" style={st.page}>
      <View style={{ alignItems: 'center', marginTop: 110 }}>
        <PdfScene scene={coverScene(A, B)} width={300} />
        <T style={{ ...st.h1, fontSize: 34, textAlign: 'center', marginTop: 26 }}>{t('COVER.TITLE', { a: A, b: B })}</T>
        <T style={{ fontFamily: 'Newsreader', fontStyle: 'italic', fontSize: 18, marginBottom: 14 }}>{t('COVER.SUB')}</T>
        <T style={st.small}>{`${t('COVER.DATE', { date })} · ${t('COVER.SESSION', { id })}`}</T>
        <T style={{ ...st.small, marginTop: 14, textAlign: 'center', maxWidth: 300 }}>{t('COVER.NOTE')}</T>
      </View>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- contents
  pages.push(
    <Page key="contents" size="A4" style={st.page}>
      <T style={st.h2}>Contents</T>
      {chapters.map((c) => (
        <Link key={c.n} src={`#ch${c.n}`} style={{ textDecoration: 'none', color: C.text }}>
          <View style={{ ...st.row, paddingVertical: 7, borderBottomWidth: 0.5, borderBottomColor: C.line }}>
            <T style={{ width: 28, fontWeight: 700, color: C.muted }}>{String(c.n)}</T>
            <T style={{ fontSize: 12 }}>{c.title}</T>
          </View>
        </Link>
      ))}
      <T style={{ ...st.small, marginTop: 14 }}>{t('NOTICE.PDF', { a: A, b: B })}</T>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 1 · the big picture
  pages.push(
    <Page key="c1" size="A4" style={st.page}>
      <Chapter n={1} title={t('CH.1.TITLE')} glance={p.overall.numeric ? t('CH.1.GLANCE', { score: int(p.overall.score) }) : t('GATE.NUMBER')}>
        <View style={st.row} wrap={false}>
          <View style={{ width: '50%', alignItems: 'center' }}>
            <PdfScene scene={gaugeScene(p.overall, p.overall.band)} width={225} />
          </View>
          <View style={{ width: '50%', alignItems: 'center' }}>
            <PdfScene scene={bridgeScene(A, B, p.aToB, p.bToA)} width={225} />
          </View>
        </View>
        <View style={{ ...st.row, flexWrap: 'wrap', marginVertical: 8 }}>
          {p.overall.band && <Chip>{p.overall.band}</Chip>}
          {p.overall.numeric && <Chip>{rangeSentence(p.overall)}</Chip>}
          <Chip>{t(`SIGNAL.${p.overall.grade ?? 'NONE'}.LABEL`)}</Chip>
        </View>
        <P>{t(`BIG.BAND.${kind}`)}</P>
        {p.capped ? <P>{t('BIG.AVERAGE.CAPPED')}</P> : p.aToB.numeric && p.bToA.numeric && p.overall.numeric ? <P>{t('BIG.AVERAGE', { score: int(p.overall.score), ab: int(p.aToB.score), ba: int(p.bToA.score) })}</P> : null}
        <P>{`${sig.anchors.length >= 2 ? t('BIG.SIGNATURE', { x: anchor(sig.anchors[0]!), y: anchor(sig.anchors[1]!) }) : t('BIG.SIGNATURE.NONE')} ${sig.growth ? t('BIG.SIGNATURE.GROWTH', { x: anchor(sig.growth) }) : ''}`.trim()}</P>
        {p.capped && (
          <Callout>
            <T>{`${t('BIG.CAPPED')}.`}</T>
          </Callout>
        )}
        {considerationAreas.length > 0 && (
          <Callout>
            <T>{t('BIG.CONSIDERATION', { areas: list(considerationAreas) })}</T>
          </Callout>
        )}
        <T style={st.h3}>{t('FOLD.SHOW')}</T>
        <Table
          head={['', 'Score', 'Likely range', 'How sure we are']}
          widths={[0.4, 0.14, 0.22, 0.24]}
          rows={[
            [t('BIG.ARROW.AB', { a: sA, b: sB }), scoreText(p.aToB), rangeText(p.aToB), t(`SIGNAL.${p.aToB.grade ?? 'NONE'}.LABEL`)],
            [t('BIG.ARROW.BA', { a: sA, b: sB }), scoreText(p.bToA), rangeText(p.bToA), t(`SIGNAL.${p.bToA.grade ?? 'NONE'}.LABEL`)],
            [t('CH.1.TITLE'), scoreText(p.overall), rangeText(p.overall), t(`SIGNAL.${p.overall.grade ?? 'NONE'}.LABEL`)],
          ]}
        />
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 2 · how to read this
  pages.push(
    <Page key="c2" size="A4" style={st.page}>
      <Chapter n={2} title={t('CH.2.TITLE')} glance={t('CH.2.GLANCE')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {([1, 2, 3, 4] as const).map((n) => (
            <View key={n} wrap={false} style={{ ...st.card, width: '48%', marginRight: n % 2 === 1 ? '4%' : 0, alignItems: 'center' }}>
              <PdfScene scene={explainerScene(n)} width={150} />
              <T style={{ ...st.h3, marginTop: 6 }}>{t(`HOW.${n}.TITLE`)}</T>
              <T style={{ fontSize: 9.5 }}>{t(`HOW.${n}.BODY`)}</T>
            </View>
          ))}
        </View>
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 3 · your six areas
  pages.push(
    <Page key="c3" size="A4" style={st.page}>
      <Chapter n={3} title={t('CH.3.TITLE')} glance={t('CH.3.GLANCE')}>
        <Fig scene={flowerScene(p.areas.map((a) => ({ short: t(`AREA.${a.area}.SHORT`), ab: a.aToB, ba: a.bToA })), A, B)} width={250} />
        <P>{t('AREAS.UNDERSTAND', { a: A, b: B })}</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {p.areas.map((a) => {
            const m = mutualityCopy(a, p.names);
            return (
              <View key={a.area} wrap={false} style={{ ...st.card, width: '31.5%', marginRight: '1.5%', padding: 8 }}>
                <T style={{ fontWeight: 600, fontSize: 9.5 }}>{areaName(a.area)}</T>
                <T style={{ fontSize: 9, color: C.muted }}>{m ? m.label : t('GATE.NOT_ENOUGH')}</T>
              </View>
            );
          })}
        </View>
        <T style={st.h3}>{t('FOLD.SHOW')}</T>
        <Table
          head={['Area', `${sA} to ${sB}`, `${sB} to ${sA}`, 'Together']}
          widths={[0.34, 0.22, 0.22, 0.22]}
          rows={p.areas.map((a) => [areaName(a.area), `${scoreText(a.aToB)} (${rangeText(a.aToB)})`, `${scoreText(a.bToA)} (${rangeText(a.bToA)})`, `${scoreText(a.together)} (${rangeText(a.together)})`])}
        />
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 4 and 5 · click, different
  pages.push(
    <Page key="c4" size="A4" style={st.page}>
      <Chapter n={4} title={t('CH.4.TITLE')} glance={t('CH.4.GLANCE')}>
        {strengths.length === 0 ? (
          <View wrap={false} style={{ alignItems: 'center' }}>
            <PdfScene scene={emptyScene()} width={140} />
            <T>{t('STRENGTH.EMPTY')}</T>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {strengths.map((s) => (
              <View key={`${s.area}-${s.facet}-${s.who ?? ''}`} wrap={false} style={{ ...st.card, width: '31.5%', marginRight: '1.5%' }}>
                <View style={{ alignItems: 'center' }}>
                  <PdfScene scene={areaScene(s.area, 'IN_SYNC')} width={130} />
                </View>
                <T style={st.eyebrow}>{areaName(s.area)}</T>
                <T style={{ fontWeight: 600, fontSize: 10 }}>{s.kind === 'shared' ? t('STRENGTH.TITLE', { facet: facetName(s.facet).toLowerCase() }) : t('STRENGTH.BRING', { x: s.who ? p.names[s.who] : '', facet: facetName(s.facet).toLowerCase() })}</T>
              </View>
            ))}
          </View>
        )}
      </Chapter>
      <View style={{ height: 22 }} />
      <Chapter n={5} title={t('CH.5.TITLE')} glance={t('CH.5.GLANCE')}>
        {diffs.length === 0 ? (
          <View wrap={false} style={{ alignItems: 'center' }}>
            <PdfScene scene={emptyScene()} width={140} />
            <T>{t('DIFF.EMPTY')}</T>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {diffs.map((d) => {
              const state = d.state as 'CLOSE' | 'DIFFERENT' | 'FAR';
              return (
                <View key={`${d.area}-${d.facet}`} wrap={false} style={{ ...st.card, width: '31.5%', marginRight: '1.5%' }}>
                  <View style={{ alignItems: 'center' }}>
                    <PdfScene scene={areaScene(d.area, state)} width={130} />
                  </View>
                  <T style={st.eyebrow}>{areaName(d.area)}</T>
                  <T style={{ fontWeight: 600, fontSize: 10 }}>{t(`DIFF.${state}.TITLE`, { facet: facetName(d.facet) })}</T>
                  <T style={st.small}>{t('DIFF.GOOD')}</T>
                </View>
              );
            })}
          </View>
        )}
        {loops.map((l) => (
          <View key={l.id} wrap={false} style={st.card}>
            <T style={st.h3}>{t(`LOOP.${l.id}.TITLE`)}</T>
            <T style={st.small}>{t(`LOOP.${l.id}.LEAD`, { a: A, b: B })}</T>
            <Fig scene={patternLoopScene([1, 2, 3, 4].map((n) => t(`LOOP.${l.id}.${n}` as 'LOOP.support.1', { a: A, b: B })) as [string, string, string, string])} width={260} />
          </View>
        ))}
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 6 · area by area
  pages.push(
    <Page key="c6" size="A4" style={st.page}>
      <Chapter n={6} title={t('CH.6.TITLE')} glance={t('CH.6.GLANCE')}>
        <T style={st.small}>{t('AREA.ORDER.NOTE')}</T>
      </Chapter>
      {p.areas.map((a) => (
        <AreaBlock key={a.area} a={a} p={p} />
      ))}
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 7 · what you each look for
  pages.push(
    <Page key="c7" size="A4" style={st.page}>
      <Chapter n={7} title={t('CH.7.TITLE')} glance={t('CH.7.GLANCE')}>
        <View style={{ flexDirection: 'row' }} wrap={false}>
          {([['AB', p.partnerNeeds.aToB], ['BA', p.partnerNeeds.bToA]] as const).map(([k, s]) => (
            <View key={k} style={{ ...st.card, width: '48%', marginRight: '2%', alignItems: 'center' }}>
              <PdfScene scene={scoreRingScene(s, s?.band ?? null)} width={110} />
              <T style={{ fontWeight: 600, textAlign: 'center' }}>{t(`PN.${k}`, { a: A, b: B })}</T>
              {s && s.numeric ? <T style={st.small}>{rangeSentence(s)}</T> : <T style={st.small}>{s ? t('GATE.NUMBER') : t('GATE.NOT_ENOUGH')}</T>}
            </View>
          ))}
        </View>
        <P>{t('PN.UNDERSTAND')}</P>
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 8 · the balance
  pages.push(
    <Page key="c8" size="A4" style={st.page}>
      <Chapter n={8} title={t('CH.8.TITLE')} glance={t('CH.8.GLANCE')}>
        <Fig scene={seesawScene(A, B, lean)} width={300} />
        <P>{p.balance.band === 'BALANCED' ? t('BAL.BALANCED') : t(p.balance.band === 'NOTABLY_UNEVEN' ? 'BAL.NOTABLY' : 'BAL.SOMEWHAT', lean >= 0 ? { x: A, y: B } : { x: B, y: A })}</P>
        <P>{t('BAL.GAP', { points: fmtGap(lean) })}</P>
        {p.balance.split && <P>{t(`BAL.SPLIT.${p.balance.split}`)}</P>}
        <P>{t('BAL.UNDERSTAND')}</P>
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  // ---------------------------------------------------------------- 9 · how sure we are, and the last page
  pages.push(
    <Page key="c9" size="A4" style={st.page}>
      <Chapter n={9} title={t('CH.9.TITLE')} glance={t('CH.9.GLANCE')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {p.areas.map((a) => (
            <View key={a.area} wrap={false} style={{ ...st.card, width: '48%', marginRight: '2%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T style={{ fontWeight: 600, maxWidth: 130 }}>{areaName(a.area)}</T>
              <SignalLine grade={a.grade} />
            </View>
          ))}
        </View>
        <P>{t('SURE.UNDERSTAND')}</P>
        <T style={st.h3}>{t('FOLD.METHOD.SHOW')}</T>
        <P>{t('METHOD.BUILD')}</P>
        <Fig scene={blocksVs50(p.areas.map((a) => ({ label: t(`AREA.${a.area}.SHORT`), value: a.together && a.together.numeric ? a.together.score : null })))} width={240} />
        <P>{`• ${t('METHOD.NOTE.TYPICAL')}`}</P>
        <P>{`• ${t('METHOD.NOTE.RANGE')}`}</P>
        <P>{`• ${t('METHOD.NOTE.GATE')}`}</P>
        <T style={st.small}>{t('METHOD.VERSIONS', { scoring: p.versions.scoring, questionnaire: p.versions.questionnaire, norms: p.versions.norms, template: 'couple-2' })}</T>
        <T style={{ ...st.small, marginTop: 4 }}>{`${generated}.`}</T>
        <View style={{ ...st.panel, marginTop: 8 }} wrap={false}>
          <T>{t('NOTICE.PREDICTION')}</T>
        </View>
      </Chapter>
      <Footer left={footer} />
    </Page>,
  );

  return (
    <Document title={coupleFileName(p, sessionId)} author="ErosIQ" subject={`Written for ${A} & ${B}`} language="en-IN" creator="ErosIQ" producer="ErosIQ">
      {pages}
    </Document>
  );
}

function AreaBlock({ a, p }: { a: CoupleArea; p: CouplePayload }) {
  const { A, B } = p.names;
  const m = mutualityCopy(a, p.names);
  const name = areaName(a.area);
  const gate = a.together ? !a.together.numeric : true;
  const f = (s: Score) => (s && s.numeric ? `${int(s.score)} (${fmtRange(s.lo, s.hi)})` : `${(s?.band ?? t('SIGNAL.NONE.LABEL')).replace(' alignment', '')}, band only`);
  return (
    <View wrap={false} style={{ ...st.card, padding: 9, marginBottom: 9 }}>
      <T style={{ ...st.h3, marginBottom: 1 }}>{`#${a.order}  ${name}`}</T>
      <T style={{ ...st.small, marginBottom: 3 }}>{t(`AREA.${a.area}.SCOPE`)}</T>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: '48%', alignItems: 'center' }}>
          <PdfScene scene={areaScene(a.area, areaState(a))} width={150} />
        </View>
        <View style={{ width: '52%' }}>
          <PdfScene scene={splitBarScene(A, B, a.aToB, a.bToA, a.together)} width={200} />
          <T style={{ fontSize: 9, fontWeight: 600, marginTop: 2 }}>{m ? m.label : ''}</T>
          <SignalLine grade={a.grade} />
          {gate && <T style={{ ...st.small, marginTop: 3 }}>{`${a.band ? `${a.band}. ` : ''}${t('GATE.AREA')}`}</T>}
        </View>
      </View>
      {m && <T style={{ fontSize: 9, marginTop: 2 }}>{m.line}</T>}
      {(['A', 'B'] as const).map((who) => (
        <View key={who}>
          {a.met[who] && <T style={{ fontSize: 9 }}>{t(`AGG.${a.met[who]!}.NAMED`, { x: p.names[who] })}</T>}
          {a.brings[who].map((x) => (
            <T key={x.facet} style={{ fontSize: 9 }}>{t(`LEV.${x.state}.NAMED`, { x: p.names[who], facet: facetName(x.facet).toLowerCase() })}</T>
          ))}
        </View>
      ))}
      <T style={{ ...st.label, marginTop: 4 }}>{t('AREA.PATTERNS.LABEL')}</T>
      {a.patterns.length === 0 ? <T style={st.small}>{t('AREA.NOPATTERNS')}</T> : <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{a.patterns.map((x) => (x.state === 'ALIGNED' || x.state === 'CLOSE' || x.state === 'DIFFERENT' || x.state === 'FAR' ? <View key={x.facet} style={{ width: '48%', marginRight: '2%' }}><FitLine state={x.state} facet={facetName(x.facet)} /></View> : null))}</View>}
      {a.consideration && <T style={{ fontSize: 9.5, marginTop: 4, fontWeight: 600 }}>{t('AREA.CONSIDERATION')}</T>}
      <T style={{ fontSize: 8.5, marginTop: 4, color: C.muted }}>{`${t('FOLD.SHOW')}. ${shortName(A, 12)} to ${shortName(B, 12)}: ${f(a.aToB)}. ${shortName(B, 12)} to ${shortName(A, 12)}: ${f(a.bToA)}. Together: ${f(a.together)}.${a.gapPoints !== null ? ` ${t('BAL.GAP', { points: fmtGap(a.gapPoints) })}` : ''}`}</T>
    </View>
  );
}
