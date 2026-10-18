import 'server-only';
import { acquiescence, normalize, type ScoringConfig } from '@erosiq/engine';
import { withSystem } from '@/server/db/system';
import { submittedVersionsSince } from '@/server/db/mutations/ops';
import { ITEM_BANK, median } from './engine-input';
import { liveScoring } from './scoring';

// Weekly data-quality figures (technical architecture - mvp.md, Operations "data-quality"): response
// patterns across everyone who submitted, as input for psychometric review. Aggregates only; nothing here
// identifies a person or shows anyone's answers.

const DAY = 86_400_000;

export async function dataQuality(days = 7) {
  const cfg = (await liveScoring()) as unknown as ScoringConfig;
  const versions = await withSystem({ action: 'cron.data_quality', targetType: 'job' }, (tx) => submittedVersionsSince(tx, new Date(Date.now() - days * DAY)));
  let attentionFailed = 0;
  let attentionAnswered = 0;
  let unsure = 0;
  let categorical = 0;
  let flaggedAcq = 0;
  const acqs: number[] = [];
  const medians: number[] = [];
  for (const v of versions) {
    const p = normalize({ responses: v.rows.map((r) => ({ itemId: r.itemId, rowKey: r.rowKey, value: r.value as never, code: r.code as never })), customQuestions: [], customAnswers: {}, medianResponseMs: null }, ITEM_BANK, cfg);
    for (const [k, want] of Object.entries(cfg.attentionChecks)) {
      const a = p.answers[k];
      if (typeof a === 'number') {
        attentionAnswered++;
        if (Math.abs(a - want) > 1e-9) attentionFailed++;
      }
    }
    for (const a of Object.values(p.answers)) {
      if (typeof a === 'string') {
        categorical++;
        if (a === 'UNSURE') unsure++;
      }
    }
    const acq = acquiescence(cfg, p.answers);
    acqs.push(acq);
    if (Math.abs(acq) > cfg.measurement.acqFlag) flaggedAcq++;
    const m = median(v.rows.map((r) => r.responseMs).filter((x): x is number => typeof x === 'number'));
    if (m !== null) medians.push(m);
  }
  const rate = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);
  const sorted = [...acqs].sort((a, b) => a - b);
  const q = (f: number) => (sorted.length ? Math.round(sorted[Math.floor((sorted.length - 1) * f)]! * 1000) / 1000 : null);
  return {
    days,
    assessments: versions.length,
    attentionFailurePercent: rate(attentionFailed, attentionAnswered),
    unsurePercent: rate(unsure, categorical),
    acquiescence: { p10: q(0.1), median: q(0.5), p90: q(0.9), flaggedPercent: rate(flaggedAcq, acqs.length) },
    medianResponseMs: median(medians),
  };
}
