import 'server-only';
import { createElement } from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import type { CouplePayload, PrivatePayload } from '@/server/loaders/couple-report';
import { CoupleReportPdf, coupleFileName } from './couple-report-pdf';
import { PrivateReportPdf, privateFileName } from './private-report-pdf';

// Makes the two couple-report PDFs on request. Nothing is stored: the bytes go straight to the reader.

const labelsOf = (item: string) => Object.fromEntries((ITEMS_BY_ID.get(item as never)?.rows ?? []).map((r) => [r.key, r.label]));
const day = (d: Date) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d);

export async function coupleReportPdf(p: CouplePayload, sessionId: string, writtenOn: Date): Promise<{ bytes: Uint8Array; name: string }> {
  const buf = await renderToBuffer(createElement(CoupleReportPdf, { p, sessionId, date: day(writtenOn), generated: `Generated ${day(new Date())}` }) as Parameters<typeof renderToBuffer>[0]);
  return { bytes: new Uint8Array(buf), name: coupleFileName(p, sessionId) };
}

export async function privateReportPdf(p: PrivatePayload, couple: CouplePayload, sessionId: string): Promise<{ bytes: Uint8Array; name: string }> {
  const me = couple.names[p.viewer];
  const partner = couple.names[p.viewer === 'A' ? 'B' : 'A'];
  const buf = await renderToBuffer(
    createElement(PrivateReportPdf, { p, me, partner, sessionId, generated: `Generated ${day(new Date())}`, rowLabels: { pn: labelsOf('14.1'), boundary: labelsOf('12.7') } }) as Parameters<typeof renderToBuffer>[0],
  );
  return { bytes: new Uint8Array(buf), name: privateFileName(me, sessionId) };
}

/** Content-Disposition with an ASCII fallback and the full UTF-8 name. */
export function attachment(name: string): string {
  const ascii = name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}.pdf"; filename*=UTF-8''${encodeURIComponent(name)}.pdf`;
}
