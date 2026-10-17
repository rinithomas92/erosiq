// Normalisation and the analyse() contract: option codes → engine inputs; safety items, free text and
// section 17 never reach scoring (Math v4 §4.4; architecture Controls "Safety items").
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content/generated/item-bank.v2.1.ts';
import { SCORING_V4_0_0 } from '../../content/src/scoring.ts';
import { analyse, normalize, type ItemBank, type ParticipantSnapshot, type ScoringConfig, type StoredResponse } from '../src/index';

// The Zod-validated content config must satisfy the engine's own config type.
const cfg: ScoringConfig = SCORING_V4_0_0 as ScoringConfig;
const bank: ItemBank = new Map(ITEMS.map((i) => [i.id, i]));

const r = (itemId: string, value: string | string[] | null, rowKey = '', code: StoredResponse['code'] = null): StoredResponse => ({ itemId, rowKey, value, code });
const snap = (responses: StoredResponse[]): ParticipantSnapshot => ({ responses, customQuestions: [], customAnswers: {}, medianResponseMs: 4000 });

/** A fully answered snapshot: the first option for every single item and matrix row, all 15.1/12.7 rows. */
function fullSnapshot(pickIndex: (id: string) => number): ParticipantSnapshot {
  const out: StoredResponse[] = [];
  for (const it of ITEMS) {
    if (it.format === 'TXT' || it.format === 'CONF') continue;
    const opts = it.options.filter((o) => o.special === null);
    const choose = opts[Math.min(pickIndex(it.id), opts.length - 1)]!.code;
    if (it.rows) for (const row of it.rows) out.push(r(it.id, choose, row.key));
    else if (it.format === 'MS') out.push(r(it.id, opts.slice(0, 3).map((o) => o.code)));
    else out.push(r(it.id, choose));
  }
  out.push(r('15.2', 'treat-as-firm-boundaries', 'non-negotiables'));
  return snap(out);
}

describe('normalize', () => {
  it('maps agreement codes to raw [0,1] values and keeps categorical codes', () => {
    const p = normalize(snap([r('1.1', 'agree'), r('1.2', 'strongly-disagree'), r('2.1', 'practical-solutions')]), bank, cfg);
    expect(p.answers).toEqual({ '1.1': 0.75, '1.2': 0, '2.1': 'practical-solutions' });
  });

  it('reverses the four items whose options run against their facet', () => {
    const p = normalize(snap([r('4.6', 'frequently-and-expressively'), r('9.4', 'very-involved'), r('3.5', 'very-little')]), bank, cfg);
    expect(p.answers).toEqual({ '4.6': 1, '9.4': 1, '3.5': 0 });
  });

  it('turns special options into special codes', () => {
    const p = normalize(snap([r('2.17', 'NSP'), r('8.8', 'WILD'), r('9.2', 'UNSURE'), r('4.10', 'PNS'), r('10.1', null, '', 'PNS')]), bank, cfg);
    expect(p.answers).toEqual({ '2.17': 'NSP', '8.8': 'WILD', '9.2': 'UNSURE', '4.10': 'PNS', '10.1': 'PNS' });
  });

  it('keys matrix rows, collects priorities, and confirms boundaries only via 15.2', () => {
    const base = [r('5.12', 'essential', 'space'), r('15.1', 'very-important', 'CON'), r('12.7', 'non-negotiable', 'a'), r('12.7', 'prefer-this', 'b')];
    const unconfirmed = normalize(snap(base), bank, cfg);
    expect(unconfirmed.answers).toEqual({ '5.12.space': 1 });
    expect(unconfirmed.priorities).toEqual({ CON: 0.75 });
    expect(unconfirmed.boundaries).toEqual({ a: { severity: 'NON_NEGOTIABLE', confirmed: false }, b: { severity: 'PREFER', confirmed: false } });
    const firm = normalize(snap([...base, r('15.2', 'treat-as-firm-boundaries', 'non-negotiables')]), bank, cfg);
    expect(firm.boundaries.a).toEqual({ severity: 'NON_NEGOTIABLE', confirmed: true });
  });

  it('drops safety items, free text and section 17 before scoring', () => {
    const p = normalize(
      snap([r('5.13', 'non-negotiable'), r('13.1', ['physical-violence']), r('16.1', 'free text'), r('17.4', 'agree'), r('17.2', 'dating')]),
      bank,
      cfg,
    );
    expect(p.answers).toEqual({});
  });
});

describe('analyse (architecture contract)', () => {
  const a = fullSnapshot(() => 1);
  const b = fullSnapshot((id) => (id.charCodeAt(0) + id.length) % 4);

  it('scores two complete snapshots end to end', () => {
    const res = analyse({ a, b, config: cfg, itemBank: bank });
    expect(res.scoringVersion).toBe('4.0.0');
    expect(res.pair).not.toBeNull();
    expect(cfg.output.bands).toContain(res.pair!.band.lower);
    for (const d of ['INT', 'PSY', 'AFF', 'VAL', 'CON', 'SPI'] as const) expect(res.dimensions[d].band).not.toBeNull();
  });

  it('gives an identical result whatever the safety, free-text and section 17 answers are', () => {
    const extras = (choice: number) => [
      r('5.13', ['doesnt-matter-to-me', 'non-negotiable'][choice]!),
      r('13.1', [['none-of-these'], ['physical-violence', 'financial-control']][choice]!),
      r('16.1', ['', 'something very personal'][choice]!),
      r('17.7', ['strongly-disagree', 'strongly-agree'][choice]!),
    ];
    const withA = (n: number) => ({ ...a, responses: [...a.responses.filter((x) => !['5.13', '13.1', '16.1', '17.7'].includes(x.itemId)), ...extras(n)] });
    const r0 = analyse({ a: withA(0), b, config: cfg, itemBank: bank });
    const r1 = analyse({ a: withA(1), b, config: cfg, itemBank: bank });
    expect(r1).toEqual(r0);
  });
});
