import 'server-only';
import { Document, Page, View } from '@react-pdf/renderer';
import { t } from '@erosiq/content';
import { areaName, facetName, privateLoops, type AreaKey } from '@/lib/report/derive';
import { fmtPoints, int } from '@/lib/report/fmt';
import { blocksWaterfall, fitDotsScene, patternLoopScene, priorityMapScene } from '@/components/report/visuals/charts';
import { emptyScene } from '@/components/report/visuals/illustrations';
import type { PrivatePayload } from '@/server/loaders/couple-report';
import { registerPdfFonts } from './fonts';
import { PdfScene } from './pdf-scene';
import { C, Footer, st, T } from './pdf-kit';

// The Just for you part as a PDF, for its owner only: priorities, must-haves, boundaries, how specific your
// preferences are, any pattern worth knowing, every small piece for your own direction (folds open), and the
// fixed "Healthy relationships" note. Same copy and derivations as the screen. Never stored.

const CODE: Record<string, string> = { INT: 'IN', PSY: 'PS', AFF: 'AF', CON: 'CO', VAL: 'VA', SPI: 'SP', PN: 'PN' };
const AREAS: AreaKey[] = ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI'];

export function privateFileName(me: string, sessionId: string): string {
  const clean = me.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'Reader';
  return `ErosIQ-${clean}-private-${sessionId.slice(0, 8).toUpperCase()}`;
}

function Card({ title, glance, children }: { title: string; glance: string; children: React.ReactNode }) {
  return (
    <View wrap={false} style={{ ...st.card, padding: 12, marginBottom: 12 }}>
      <T style={st.h3}>{title}</T>
      <T style={{ ...st.small, marginBottom: 6 }}>{glance}</T>
      {children}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 6 }}>
      <PdfScene scene={emptyScene()} width={110} />
      <T style={{ fontSize: 9.5, textAlign: 'center' }}>{text}</T>
    </View>
  );
}

export function PrivateReportPdf({
  p,
  me,
  partner,
  sessionId,
  generated,
  rowLabels,
}: {
  p: PrivatePayload;
  me: string;
  partner: string;
  sessionId: string;
  generated: string;
  rowLabels: { pn: Record<string, string>; boundary: Record<string, string> };
}) {
  registerPdfFonts();
  const id = sessionId.slice(0, 8).toUpperCase();
  const footer = `Private pages for ${me} · Session ${id} · ${generated}`;
  const items = (Object.entries(p.priorities) as [string, PrivatePayload['priorities'][keyof PrivatePayload['priorities']]][]).filter(([, v]) => v.quadrant).map(([k, v]) => ({ code: CODE[k]!, key: k, quadrant: v.quadrant! }));
  const rows = p.partnerNeeds.rows;
  const metCount = rows.filter((r) => r.state === 'MET').length;
  const loops = privateLoops(p);
  const pnLabel = (n: number) => rowLabels.pn[String(n)] ?? `Quality ${n}`;
  const bLabel = (r: string) => (r === 'custom' ? 'One of your own questions' : (rowLabels.boundary[r] ?? r));

  return (
    <Document title={privateFileName(me, sessionId)} author="ErosIQ" subject={`Private pages for ${me}`} language="en-IN" creator="ErosIQ" producer="ErosIQ">
      <Page size="A4" style={st.page}>
        <T style={st.eyebrow}>{t('TAB.PRIVATE')}</T>
        <T style={st.h1}>{t('TAB.PRIVATE')}</T>
        <T style={st.lead}>{t('PRIV.INTRO')}</T>
        <View style={{ height: 6 }} />

        <Card title={t('PRIV.PRIORITIES.TITLE')} glance={t('PRIV.PRIORITIES.GLANCE')}>
          {items.length === 0 ? (
            <Empty text={t('PRIV.PRIORITIES.EMPTY')} />
          ) : (
            <View style={{ flexDirection: 'row' }}>
              <View style={{ width: '55%' }}>
                <PdfScene scene={priorityMapScene(items)} width={225} />
              </View>
              <View style={{ width: '45%' }}>
                {(['HIGH_HIGH', 'HIGH_LOW', 'LOW_HIGH', 'LOW_LOW'] as const).map((q) => {
                  const inQ = items.filter((i) => i.quadrant === q);
                  return inQ.length ? (
                    <View key={q} style={{ marginBottom: 5 }}>
                      <T style={st.label}>{t(`QUAD.${q}`)}</T>
                      <T style={st.small}>{inQ.map((i) => `${i.code} ${areaName(i.key as AreaKey | 'PN')}`).join(' · ')}</T>
                    </View>
                  ) : null;
                })}
              </View>
            </View>
          )}
          <T style={st.small}>{t('PRIV.PRIORITIES.UNDERSTAND')}</T>
        </Card>

        <Card title={t('PRIV.MUSTHAVES.TITLE')} glance={t('PRIV.MUSTHAVES.GLANCE')}>
          {rows.length === 0 ? (
            <Empty text={t('PRIV.MUSTHAVES.EMPTY')} />
          ) : (
            <>
              <T style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{t('PRIV.MUSTHAVES.COUNT', { n: metCount, total: rows.length })}</T>
              {rows.map((r) => (
                <View key={r.row} style={{ ...st.row, justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 3 }}>
                  <T style={{ width: '68%', fontSize: 9.5 }}>{pnLabel(r.row)}</T>
                  <T style={{ fontSize: 9, fontWeight: 600 }}>{t(`STATE.${r.state}`)}</T>
                </View>
              ))}
            </>
          )}
          {p.partnerNeeds.customMet.total > 0 && <T style={{ fontSize: 9.5, marginTop: 4 }}>{t('PRIV.MUSTHAVES.CUSTOM', { n: p.partnerNeeds.customMet.met, total: p.partnerNeeds.customMet.total })}</T>}
        </Card>

        <Card title={t('PRIV.BOUNDARIES.TITLE')} glance={t('PRIV.BOUNDARIES.GLANCE')}>
          {p.boundaries.rows.length === 0 ? (
            <Empty text={t('PRIV.BOUNDARIES.EMPTY')} />
          ) : (
            p.boundaries.rows.map((c, i) => (
              <View key={`${c.row}-${i}`} style={{ ...st.row, justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 3 }}>
                <T style={{ width: '68%', fontSize: 9.5, fontWeight: 600 }}>{bLabel(c.row)}</T>
                <T style={{ fontSize: 9, fontWeight: 600 }}>{t(`STATE.${c.state}`)}</T>
              </View>
            ))
          )}
          <T style={{ ...st.small, marginTop: 4 }}>{t('PRIV.BOUNDARIES.UNDERSTAND')}</T>
        </Card>

        <Card title={t('PRIV.SELECT.TITLE')} glance={t('PRIV.SELECT.GLANCE')}>
          {p.selectivity.percentile === null ? <Empty text={t('PRIV.SELECT.EMPTY')} /> : <T style={{ fontSize: 12 }}>{t('PRIV.SELECT.LINE', { n: int(p.selectivity.percentile) })}</T>}
        </Card>

        {loops.map((l) => (
          <View key={l.id} wrap={false} style={{ ...st.card, padding: 12 }}>
            <T style={st.h3}>{t(`LOOP.${l.id}.TITLE`)}</T>
            <T style={st.small}>{t(`LOOP.${l.id}.LEAD`, { a: '', b: partner })}</T>
            <View style={{ alignItems: 'center', marginTop: 4 }}>
              <PdfScene scene={patternLoopScene([1, 2, 3, 4].map((n) => t(`LOOP.${l.id}.${n}` as 'LOOP.support.1', { a: '', b: partner })) as [string, string, string, string])} width={260} />
            </View>
          </View>
        ))}
        <Footer left={footer} />
      </Page>

      <Page size="A4" style={st.page}>
        <T style={st.h2}>{t('PRIV.TABLE.TITLE')}</T>
        <T style={{ ...st.small, marginBottom: 6 }}>{t('PRIV.TABLE.HELP')}</T>
        <View wrap={false} style={{ alignItems: 'center', marginBottom: 8 }}>
          <PdfScene scene={blocksWaterfall(p.waterfall.base, p.waterfall.steps.map((s) => ({ label: t(`AREA.${s.component}.SHORT`), points: s.points })), p.waterfall.total)} width={320} />
        </View>
        {AREAS.map((k) => {
          const fs = p.facets.filter((f) => f.dimension === k);
          const brings = p.partnerBrings.find((b) => b.dimension === k);
          if (!fs.length && !brings) return null;
          return (
            <View key={k} wrap={false} style={{ marginBottom: 8 }}>
              <T style={{ ...st.label, marginBottom: 2 }}>{areaName(k)}</T>
              {fs.map((f) => (
                <View key={f.facet} style={{ ...st.row, justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 2.5 }}>
                  <T style={{ width: '42%', fontSize: 9 }}>{facetName(f.facet)}</T>
                  <View style={{ ...st.row, width: '24%' }}>
                    {(f.state === 'ALIGNED' || f.state === 'CLOSE' || f.state === 'DIFFERENT' || f.state === 'FAR') && (
                      <>
                        <PdfScene scene={fitDotsScene(f.state)} width={30} />
                        <T style={{ fontSize: 8, marginLeft: 4 }}>{t(`FIT.${f.state}.LABEL`)}</T>
                      </>
                    )}
                  </View>
                  <T style={{ width: '34%', fontSize: 8.5, color: C.muted, textAlign: 'right' }}>{`${fmtPoints(f.points)} ${t('PRIV.TABLE.POINTS')} · ${t('PRIV.TABLE.ROOM', { n: fmtPoints(f.leverage).replace('+', '') })}`}</T>
                </View>
              ))}
              {brings && (
                <View style={{ ...st.row, justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 2.5 }}>
                  <T style={{ width: '60%', fontSize: 9, fontWeight: 600 }}>{t('PRIV.TABLE.BRINGS', { x: partner })}</T>
                  <T style={{ width: '40%', fontSize: 8.5, color: C.muted, textAlign: 'right' }}>{`${fmtPoints(brings.points)} ${t('PRIV.TABLE.POINTS')} · ${t('PRIV.TABLE.ROOM', { n: fmtPoints(brings.leverage).replace('+', '') })}`}</T>
                </View>
              )}
            </View>
          );
        })}
        {p.lessDeveloped.length > 0 && (
          <View wrap={false} style={{ marginBottom: 8 }}>
            <T style={st.label}>{t('PRIV.TABLE.LESS')}</T>
            {p.lessDeveloped.map((x) => (
              <T key={x.facet} style={{ fontSize: 9.5 }}>{t('PRIV.TABLE.LESS.LINE', { facet: facetName(x.facet).toLowerCase() })}</T>
            ))}
          </View>
        )}
        <View wrap={false} style={{ ...st.panel, marginTop: 8 }}>
          <T style={st.h3}>{t('SAFETY.NOTE.TITLE')}</T>
          <T>{t('SAFETY.NOTE')}</T>
        </View>
        <Footer left={footer} />
      </Page>
    </Document>
  );
}
