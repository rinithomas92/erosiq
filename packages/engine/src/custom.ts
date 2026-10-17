// User-authored questions (Math v4 "Custom and session-specific questions"): structured only, author's
// direction only, inside Partner Needs, shrunk toward neutral and capped. Free text is never scored.
import { psi } from './operators';
import type { Direction } from './facets';
import type { Consideration, CustomScore } from './types';

export function customScores(d: Direction): { scored: CustomScore[]; considerations: Consideration[] } {
  const { p } = d;
  const o = p.o;
  const cc = p.cfg.custom;
  const answers = d.B.raw.customAnswers ?? {};
  const scored: CustomScore[] = [];
  const cons: Consideration[] = [];
  for (const q of d.A.raw.customQuestions ?? []) {
    if (q.format === 'free_text') continue; // never scored (PRD SC-11)
    const ans = answers[q.id];
    if (ans === undefined || ans === null) {
      scored.push({ id: q.id, nu: q.importance, s: null, c: 0 });
      continue;
    }
    let c = 1;
    let s: number;
    if (q.format === 'yes_no') {
      if (ans === 'UNSURE') {
        s = 0.5;
        c = cc.unsureCoverage;
      } else {
        s = ans === q.acceptable ? 1 : 0;
      }
    } else if (q.format === 'single_choice') {
      const mark = q.acceptable[String(ans)] ?? 'not';
      s = mark === 'ideal' ? 1 : mark === 'acceptable' ? 0.5 : 0;
    } else {
      const x = ans as number;
      const t = q.acceptable.level;
      const tau = p.tau(q.importance);
      const dir = q.acceptable.direction;
      s = dir === 'at_least' ? psi(Math.max(0, t - x), tau, o.deltaM) : dir === 'about' ? psi(Math.abs(x - t), tau, o.delta) : psi(Math.max(0, x - t), tau, o.delta);
    }
    const unmet = ans === 'UNSURE' || s < 1;
    const dimension = q.dimension ?? 'PN';
    if (q.isLimit && q.templateId) {
      // Reviewed template with a factual format: evaluated like a 12.7 row, outside the score.
      if (ans === 'UNSURE') cons.push({ source: 'custom', row: q.id, dimension, state: 'DISCUSS' });
      else if (s === 0) cons.push({ source: 'custom', row: q.id, dimension, state: 'HARD' });
      continue;
    }
    if ((q.isLimit || ans === 'UNSURE') && unmet) cons.push({ source: 'custom', row: q.id, dimension, state: 'DISCUSS' });
    scored.push({ id: q.id, nu: q.importance, s: cc.rhoC * s + (1 - cc.rhoC) * 0.5, c });
  }
  return { scored, considerations: cons };
}
