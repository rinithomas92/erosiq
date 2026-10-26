import 'server-only';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from '@react-pdf/renderer';
import { LIGHT_HEX } from '@/components/report/draw/tokens';

// Small building blocks for the couple report PDFs: a text component that switches font by script, shared
// styles, a footer, chips and a simple table. Always light; A4 portrait.

export const C = { ...LIGHT_HEX, ink: '#321C2C' };
const DEVANAGARI = /([ऀ-ॿ][ऀ-ॿ\s‌‍]*)/;

type Style = Record<string, unknown>;

/** Text that uses Noto Sans Devanagari for runs of Devanagari and the style's own font for everything else. */
export function T({ children, style }: { children: string | number; style?: Style | Style[] }) {
  const s = String(children);
  const parts = s.split(DEVANAGARI).filter((x) => x !== '');
  if (parts.length === 1 && !DEVANAGARI.test(parts[0]!)) return <Text style={style as never}>{s}</Text>;
  return (
    <Text style={style as never}>
      {parts.map((p, i) => (DEVANAGARI.test(p) ? <Text key={i} style={{ fontFamily: 'Noto Sans Devanagari' }}>{p}</Text> : p))}
    </Text>
  );
}

export const st = StyleSheet.create({
  page: { backgroundColor: C.surface, color: C.text, paddingTop: 48, paddingBottom: 84, paddingHorizontal: 52, fontFamily: 'Plus Jakarta Sans', fontSize: 10.5, lineHeight: 1.5 },
  eyebrow: { fontSize: 8, letterSpacing: 1, color: C.muted, fontWeight: 700, marginBottom: 6, textTransform: 'uppercase' },
  h1: { fontFamily: 'Newsreader', fontSize: 30, lineHeight: 1.15, marginBottom: 8 },
  h2: { fontFamily: 'Newsreader', fontSize: 22, lineHeight: 1.2, marginBottom: 6 },
  h3: { fontFamily: 'Newsreader', fontSize: 15, lineHeight: 1.25, marginBottom: 4 },
  lead: { fontSize: 13, lineHeight: 1.45, marginBottom: 10 },
  p: { marginBottom: 6 },
  small: { fontSize: 8.5, color: C.muted },
  label: { fontSize: 9.5, fontWeight: 600 },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 10, marginBottom: 8, backgroundColor: C.surface },
  panel: { borderWidth: 1.5, borderColor: C.mark, borderRadius: 8, padding: 8, marginBottom: 8, backgroundColor: C.tint },
  row: { flexDirection: 'row', alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.tint, borderRadius: 10, paddingVertical: 2, paddingHorizontal: 8, marginRight: 6, marginBottom: 4, alignSelf: 'flex-start' },
  // Anchored from the top: react-pdf mislays a bottom-anchored fixed footer (it landed thousands of points off the page).
  footer: { position: 'absolute', top: 842 - 66, left: 52, right: 52, borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 6, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: C.muted },
});

export function Chip({ children }: { children: string }) {
  return (
    <View style={st.chip}>
      <T style={{ fontSize: 9, fontWeight: 600 }}>{children}</T>
    </View>
  );
}

export function Footer({ left }: { left: string }) {
  return (
    <View fixed style={st.footer}>
      <T style={{ fontSize: 8, color: C.muted, maxWidth: 380 }}>{left}</T>
      <Text style={{ fontSize: 8, color: C.muted }} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

/** A table with a bold first column; widths are fractions of the row. */
export function Table({ head, rows, widths }: { head: string[]; rows: string[][]; widths: number[] }) {
  return (
    <View wrap={false} style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 3 }}>
        {head.map((h, i) => (
          <View key={i} style={{ width: `${widths[i]! * 100}%` }}>
            <T style={{ fontSize: 8.5, color: C.muted, fontWeight: 600 }}>{h || ' '}</T>
          </View>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 3 }}>
          {r.map((c, i) => (
            <View key={i} style={{ width: `${widths[i]! * 100}%`, paddingRight: 4 }}>
              <T style={{ fontSize: 9, fontWeight: i === 0 ? 600 : 400 }}>{c || ' '}</T>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function Callout({ children }: { children: ReactNode }) {
  return <View style={st.panel} wrap={false}>{children}</View>;
}
