import 'server-only';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import type { ReportPayload } from '@/server/domain/scores';
export type { AreaView, FacetAttribution, FreeResult, PublicScore, ReportPayload } from '@/server/domain/scores';
import { DIMENSIONS, REPORT_COPY, REPORT_SECTIONS } from '@erosiq/content';
import { requireProfile } from '@/server/auth/session';
import { getOwnReport, isUnlocked } from '@/server/db/queries/reports';
import { generateReports, type ReportEntry } from '@/server/domain/report';
import { getConnection, type MapView } from './connections';

// 24 · Personalised report: the caller's own report, rendered from stored copy IDs and derived fill-ins.

export interface RenderedSection {
  id: string;
  title: string;
  blocks: { id: string; title?: string; dimension?: { key: string; name: string; band: string } ; text: string }[];
}

export interface ReportView {
  sessionId: string;
  partnerName: string;
  firstName: string;
  map: MapView;
  sections: RenderedSection[];
  copyVersion: string;
  generatedAt: Date;
}

const fill = (s: string, v: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export async function getMyReport(sessionId: string): Promise<{ state: 'locked' } | { state: 'generating' } | { state: 'ready'; report: ReportView } | null> {
  const { user, profile } = await requireProfile();
  const c = await getConnection(sessionId);
  if (!c || !c.map) return null;
  if (!(await isUnlocked(user.id, sessionId))) return { state: 'locked' };
  let r = await getOwnReport(user.id, sessionId);
  if (!r) {
    await generateReports(sessionId); // retried on view if an earlier attempt failed (architecture: Payments)
    r = await getOwnReport(user.id, sessionId);
    if (!r) return { state: 'generating' };
  }
  const entries = r.copyIds as ReportEntry[];
  const dimName = Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.name]));
  const sections: RenderedSection[] = REPORT_SECTIONS.map((s) => ({
    id: s.id,
    title: s.title,
    blocks: entries
      .filter((e) => e.section === s.id && REPORT_COPY[e.id])
      .map((e) => {
        const b = REPORT_COPY[e.id]!;
        // Only a dimension's first block carries its heading (the low-confidence note follows it).
        const first = e.dimension && entries.findIndex((x) => x.section === s.id && x.dimension === e.dimension) === entries.indexOf(e);
        const dm = first ? c.map!.dimensions.find((d) => d.key === e.dimension) : undefined;
        return {
          id: e.id,
          ...(b.title && s.id !== 'dimensions' ? { title: fill(b.title, e.vars) } : {}),
          ...(dm ? { dimension: { key: dm.key, name: dimName[dm.key]!, band: dm.band ? (dm.band.lower === dm.band.upper ? dm.band.lower : `${dm.band.lower} to ${dm.band.upper}`) : 'Not enough answers' } } : {}),
          text: fill(b.text, e.vars),
        };
      }),
  }));
  return { state: 'ready', report: { sessionId, partnerName: c.name ?? 'your partner', firstName: profile.firstName, map: c.map, sections, copyVersion: r.copyVersion, generatedAt: r.generatedAt } };
}

// ---------------------------------------------------------------- Math v5 detailed report

export interface ReportV5View {
  sessionId: string;
  me: string;
  them: string;
  payload: ReportPayload;
  /** Labels for the reader's own 14.1 rows and 12.7 boundary rows (question text, not partner data). */
  rowLabels: { pn: Record<string, string>; boundary: Record<string, string> };
  generatedAt: Date;
  date: string;
}

const labelsOf = (item: string) => Object.fromEntries((ITEMS_BY_ID.get(item as never)?.rows ?? []).map((r) => [r.key, r.label]));

/** The caller's own v5 report payload, filtered on the server when it was generated (Layer 6.8). */
export async function getMyReportV5(sessionId: string): Promise<{ state: 'locked' } | { state: 'generating' } | { state: 'ready'; report: ReportV5View } | null> {
  const { user, profile } = await requireProfile();
  const c = await getConnection(sessionId);
  if (!c || !c.free) return null;
  if (!(await isUnlocked(user.id, sessionId))) return { state: 'locked' };
  let r = await getOwnReport(user.id, sessionId);
  if (!r?.payload) {
    await generateReports(sessionId);
    r = await getOwnReport(user.id, sessionId);
    if (!r?.payload) return { state: 'generating' };
  }
  const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(r.generatedAt);
  return {
    state: 'ready',
    report: {
      sessionId,
      me: profile.firstName,
      them: c.name ?? 'your partner',
      payload: r.payload as ReportPayload,
      rowLabels: { pn: labelsOf('14.1'), boundary: labelsOf('12.7') },
      generatedAt: r.generatedAt,
      date,
    },
  };
}
