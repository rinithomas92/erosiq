import 'server-only';
import path from 'node:path';
import { Document, Font, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { MAP_COPY } from '@erosiq/content';
import type { ReportView } from '@/server/loaders/report';

// The report as a PDF (technical architecture - mvp.md, "PDF"): the same sections and copy as the page,
// always light, with version stamps and "descriptive, not predictive" in the footer. Streamed, never stored.
// Fonts: Newsreader 400/500 and Source Sans 3 400/600/700 from Fontsource (Branding: Typography; D-068).

// A plain path, not require.resolve: the bundler would otherwise try to bundle every font file. The files are
// shipped with the PDF route through outputFileTracingIncludes (next.config.ts).
const file = (pkg: string, name: string) => path.join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', `${name}.woff`);
Font.register({
  family: 'Newsreader',
  fonts: [
    { src: file('newsreader', 'newsreader-latin-400-normal'), fontWeight: 400 },
    { src: file('newsreader', 'newsreader-latin-500-normal'), fontWeight: 500 },
  ],
});
Font.register({
  family: 'Source Sans 3',
  fonts: [
    { src: file('source-sans-3', 'source-sans-3-latin-400-normal'), fontWeight: 400 },
    { src: file('source-sans-3', 'source-sans-3-latin-600-normal'), fontWeight: 600 },
    { src: file('source-sans-3', 'source-sans-3-latin-700-normal'), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((w) => [w]);

const PLUM = '#48283F';
const MUTED = '#634E5B';
const TINT = '#F3E6E2';

const s = StyleSheet.create({
  page: { backgroundColor: '#FFFDFB', color: PLUM, paddingTop: 48, paddingBottom: 64, paddingHorizontal: 56, fontFamily: 'Source Sans 3', fontSize: 11, lineHeight: 1.55 },
  eyebrow: { fontSize: 8, letterSpacing: 1, color: MUTED, fontFamily: 'Source Sans 3', fontWeight: 700, marginBottom: 6 },
  h1: { fontFamily: 'Newsreader', fontSize: 28, marginBottom: 8 },
  h2: { fontFamily: 'Newsreader', fontSize: 18, marginTop: 18, marginBottom: 6 },
  h3: { fontFamily: 'Source Sans 3', fontWeight: 700, fontSize: 11, marginTop: 8, marginBottom: 2 },
  muted: { color: MUTED, fontSize: 9 },
  p: { marginBottom: 6 },
  panel: { backgroundColor: TINT, borderWidth: 1.5, borderColor: PLUM, borderRadius: 8, padding: 10, marginBottom: 6 },
  footer: { position: 'absolute', bottom: 28, left: 56, right: 56, fontSize: 8, color: MUTED, borderTopWidth: 0.5, borderTopColor: '#E6D6D3', paddingTop: 6 },
});

export function ReportPdf({ report }: { report: ReportView }) {
  return (
    <Document title={`ErosIQ report · You & ${report.partnerName}`} author="ErosIQ" creator="ErosIQ">
      <Page size="A4" style={s.page}>
        <Text style={s.eyebrow}>{`${report.firstName.toUpperCase()}’S REPORT · YOU & ${report.partnerName.toUpperCase()}`}</Text>
        <Text style={s.h1}>Your perspective on this connection</Text>
        <Text style={s.muted}>{`Written for you. ${report.partnerName} has their own report. Neither shows the other’s answers.`}</Text>
        {report.sections.map((sec) => (
          <View key={sec.id} wrap>
            <Text style={s.h2}>{sec.title}</Text>
            {sec.id === 'summary' && <Text style={[s.p, { fontWeight: 700, fontSize: 13 }]}>{report.map.pairLabel}</Text>}
            {sec.blocks.map((b, i) => {
              const panel = sec.id === 'boundaries' && b.id.startsWith('BND-') && b.id !== 'BND-INTRO' && b.id !== 'BND-NONE';
              return (
                <View key={`${b.id}-${i}`} style={panel ? s.panel : undefined} wrap={false}>
                  {b.dimension && <Text style={s.h3}>{`${b.dimension.name} · ${b.dimension.band}`}</Text>}
                  <Text style={b.id === 'DIM-LOW-CONFIDENCE' ? [s.p, s.muted] : s.p}>{b.text}</Text>
                </View>
              );
            })}
          </View>
        ))}
        <Text
          style={s.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Descriptive, not predictive. ${MAP_COPY.nonPredictor} Report copy ${report.copyVersion}; map from assessment versions ${report.map.myVersion} and ${report.map.theirVersion}. Page ${pageNumber} of ${totalPages}.`
          }
        />
      </Page>
    </Document>
  );
}
