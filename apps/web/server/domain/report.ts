import 'server-only';
import jsonLogic from 'json-logic-js';
import { DIMENSIONS, REPORT_COPY, REPORT_COPY_VERSION, REPORT_RULES, type PairBand } from '@erosiq/content';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import type { EngineResult } from '@erosiq/engine';
import { withSystem } from '@/server/db/system';
import type { Tx } from '@/server/db/client';
import { entitlementOf, flagsFor, moveReportState, resultForReport, snapshotFor, upsertReport } from '@/server/db/mutations/payments';
import { getSession, profileCard } from '@/server/db/mutations/sessions';
import type { StoredMap } from './map';
import { notify } from './notify';
import { writeCoupleReports } from './couple-report';
import { payloadFor, sessionScoresIn } from './scores';
import { coupleReportV2 } from '@/server/flags';

// Personalised report assembly (technical architecture - mvp.md, Reports): derived values in, copy IDs
// out. Each person's report uses the shared result plus their own snapshot and their own considerations
// only. Stored as copy IDs with derived fill-ins (names, band words, counts) so it renders the same forever.

export interface ReportEntry {
  id: string;
  /** Section the block renders in; dimension deep-dives also carry their key. */
  section: string;
  dimension?: string;
  vars?: Record<string, string | number>;
}

const BAND_KEY: Record<string, 'STRONG' | 'MODERATE' | 'SOME'> = { 'Strong alignment': 'STRONG', 'Moderate alignment': 'MODERATE', 'Some alignment': 'SOME' };
const RATING = ['low', 'moderate', 'important', 'very-important', 'essential'];
const DIM_NAME = Object.fromEntries(DIMENSIONS.map((d) => [d.key, d.name])) as Record<string, string>;
const ROW_LABEL = Object.fromEntries((ITEMS_BY_ID.get('12.7' as never)?.rows ?? []).map((r) => [r.key, r.label]));
const list = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const bandWord = (b: { lower: PairBand; upper: PairBand } | null) => (!b ? 'not enough answers' : b.lower === b.upper ? b.lower : `${b.lower} to ${b.upper}`).toLowerCase();

function ids(rule: unknown, data: unknown): string[] {
  const out = jsonLogic.apply(rule as jsonLogic.RulesLogic, data) as unknown;
  const arr = Array.isArray(out) ? out : out ? [out] : [];
  return arr.filter((x): x is string => typeof x === 'string' && x in REPORT_COPY);
}

/** Pure selection, exported for tests: everything the rules see is derived, never a raw answer. */
export function selectReport(input: {
  map: StoredMap;
  result: EngineResult;
  direction: 'AB' | 'BA';
  priorities: Record<string, string>;
  flags: { state: string; dimension: string; copyId: string }[];
  partner: string;
}): ReportEntry[] {
  const { map, result, direction, priorities, flags, partner } = input;
  const out: ReportEntry[] = [];
  const push = (section: string, xs: string[], vars?: Record<string, string | number>, dimension?: string) => {
    for (const id of xs) out.push({ id, section, ...(vars ? { vars } : {}), ...(dimension ? { dimension } : {}) });
  };

  const pair = map.pair ? { ...map.pair, key: BAND_KEY[map.pair.lower] } : null;
  push('summary', ids(REPORT_RULES.summary, { pair, capped: Boolean(map.pair?.capped) }), pair ? { lower: pair.lower, upper: pair.upper } : undefined);

  const dims = DIMENSIONS.map((d) => {
    const s = map.dimensions[d.key];
    return { key: d.key, band: s?.band ? BAND_KEY[s.band.lower]! : 'NONE', lowConfidence: s?.confidence === 'Low', shown: s?.band ?? null };
  });

  const ratings = DIMENSIONS.map((d) => RATING.indexOf(priorities[d.key] ?? 'important'));
  const top = Math.max(...ratings);
  const even = ratings.every((r) => r === ratings[0]);
  const topDims = DIMENSIONS.filter((_, i) => ratings[i] === top).slice(0, 3);
  push('perspective', ids(REPORT_RULES.perspective, { priorities: { even } }), {
    partner,
    areas: list(topDims.map((d) => d.name)),
    bands: list(topDims.map((d) => `${d.name}, ${bandWord(map.dimensions[d.key]?.band ?? null)}`)),
  });

  for (const d of dims) push('dimensions', ids(REPORT_RULES.dimension, d), undefined, d.key);

  const align = dims.filter((d) => d.band === 'STRONG').map((d) => DIM_NAME[d.key]!);
  const worth = dims.filter((d) => d.band === 'SOME').map((d) => DIM_NAME[d.key]!);
  push('align', ids(REPORT_RULES.align, { align }), { areas: list(align) });
  push('worth', ids(REPORT_RULES.worth, { worth }), { areas: list(worth) });

  // Boundaries: only this person's own considerations, with fixed wording per state (Math v4 §4.4).
  const own = flags.filter((f) => f.copyId.startsWith('BND-'));
  const custom = result.directions[direction].custom.filter((c) => c.s !== null);
  const met = custom.filter((c) => (c.s ?? 0) > 0.5).length;
  push('boundaries', ids(REPORT_RULES.boundaries, { boundaries: own, custom: { total: custom.length } }), { partner });
  const order = { HARD: 0, SOFT: 1, DISCUSS: 2 } as Record<string, number>;
  for (const f of [...own].sort((a, b) => order[a.state]! - order[b.state]!)) {
    const row = f.copyId.split('-')[1]!;
    push('boundaries', [`BND-${f.state}`], { row: ROW_LABEL[row] ?? row, partner });
  }
  if (custom.length) push('boundaries', ['CUSTOM-SUMMARY'], { partner, met, total: custom.length });
  if (flags.some((f) => f.copyId.startsWith('CUSTOM-'))) push('boundaries', ['CUSTOM-LIMIT']);

  push('combined', ids(REPORT_RULES.combined, { balance: result.pair?.balance ?? null }));
  return out;
}

async function buildFor(tx: Tx, sessionId: string, ownerId: string, partnerId: string, direction: 'AB' | 'BA') {
  const r = await resultForReport(tx, sessionId);
  const snap = await snapshotFor(tx, sessionId, ownerId);
  if (!r || !snap) throw new Error('report inputs missing');
  const partner = (await profileCard(tx, partnerId))?.firstName ?? 'your partner';
  const entries = selectReport({
    map: r.dimensionBands as StoredMap,
    result: r.engineResult as EngineResult,
    direction,
    priorities: snap.priorities as Record<string, string>,
    flags: await flagsFor(tx, sessionId, ownerId),
    partner,
  });
  // Math v5 Layer 6.8: the payload this person's report renders from, filtered here on the server.
  const scores = await sessionScoresIn(tx, sessionId);
  const payload = scores ? payloadFor(scores, direction === 'AB' ? 'A' : 'B') : null;
  await upsertReport(tx, { sessionId, ownerId, copyIds: entries, copyVersion: REPORT_COPY_VERSION, payload });
}

/**
 * After the entitlement commits: REPORT LOCKED → GENERATING → READY (FAILED on error, retried on the next
 * view). Idempotent: an already-ready session is left as it is.
 */
export async function generateReports(sessionId: string): Promise<'ready' | 'locked' | 'failed'> {
  try {
    let fresh: [string, string] | null = null;
    const out = await withSystem({ action: 'report.generate', targetType: 'session', targetId: sessionId }, async (tx): Promise<'ready' | 'locked'> => {
      const s = await getSession(tx, sessionId);
      if (!s || !s.participantBId || s.state !== 'RESULTS_READY' || !(await entitlementOf(tx, sessionId))) return 'locked';
      if (s.reportState === 'READY') return 'ready';
      if (!(await moveReportState(tx, sessionId, ['LOCKED', 'FAILED'], 'GENERATING'))) return s.reportState === 'GENERATING' ? 'ready' : 'locked';
      await buildFor(tx, sessionId, s.participantAId, s.participantBId, 'AB');
      await buildFor(tx, sessionId, s.participantBId, s.participantAId, 'BA');
      if (coupleReportV2()) await writeCoupleReports(tx, sessionId, s.participantAId, s.participantBId);
      await moveReportState(tx, sessionId, ['GENERATING'], 'READY');
      fresh = [s.participantAId, s.participantBId];
      return 'ready';
    });
    const f = fresh as [string, string] | null;
    if (f) {
      await notify(f[0], 'reports_unlocked', { sessionId, otherId: f[1] });
      await notify(f[1], 'reports_unlocked', { sessionId, otherId: f[0] });
    }
    return out;
  } catch (e) {
    console.error('report generation failed', { sessionId, name: (e as Error).name });
    await withSystem({ action: 'report.generate_failed', targetType: 'session', targetId: sessionId }, (tx) => moveReportState(tx, sessionId, ['GENERATING'], 'FAILED')).catch(
      () => undefined,
    );
    return 'failed';
  }
}

/**
 * Admin "trigger a report regeneration" (architecture: Admin area): rebuilds both reports from the frozen
 * result with the current copy version. A report that never finished goes through generateReports.
 */
export async function regenerateReports(sessionId: string): Promise<'ready' | 'locked' | 'failed'> {
  const rebuilt = await withSystem({ action: 'admin.report_regenerated', targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await getSession(tx, sessionId);
    if (!s || !s.participantBId || s.reportState !== 'READY') return false;
    await buildFor(tx, sessionId, s.participantAId, s.participantBId, 'AB');
    await buildFor(tx, sessionId, s.participantBId, s.participantAId, 'BA');
    return true;
  });
  return rebuilt ? 'ready' : generateReports(sessionId);
}
