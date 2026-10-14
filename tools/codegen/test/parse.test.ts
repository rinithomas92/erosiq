import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItemBank, seedSql, AGREEMENT_LABELS } from '../src/parse.ts';

const csv = readFileSync(path.resolve(import.meta.dirname, '../../../packages/content/item-bank.v2.1.csv'), 'utf8');
const items = parseItemBank(csv);
const byId = new Map(items.map((i) => [i.id, i]));
const get = (id: string) => {
  const it = byId.get(id);
  if (!it) throw new Error(`missing ${id}`);
  return it;
};

describe('item bank v2.1 codegen', () => {
  it('parses every row with a unique id', () => {
    expect(items).toHaveLength(147);
    expect(new Set(items.map((i) => i.id)).size).toBe(147);
  });

  it('never leaves an unresolved "Same N options" reference', () => {
    for (const it of items) for (const o of it.options) expect(o.label ?? '').not.toMatch(/^Same \d/);
    expect(get('2.17').options.map((o) => o.label)).toEqual([
      ...get('2.16').options.map((o) => o.label),
      'No strong preference',
    ]);
    expect(get('11.5').options.slice(0, 5).map((o) => o.label)).toEqual(get('11.2').options.map((o) => o.label));
  });

  it('maps agreement items to five evenly spaced values', () => {
    const a = get('1.1');
    expect(a.options.map((o) => o.label)).toEqual(AGREEMENT_LABELS);
    expect(a.options.map((o) => o.value)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(get('1.2').keying).toBe('R');
  });

  it('assigns special codes exactly as Math v4 lists them', () => {
    expect(get('2.17').options.at(-1)?.special).toBe('NSP');
    expect(get('1.7').options.at(-1)?.special).toBe('NSP');
    for (const id of ['6.7', '6.8', '8.8', '9.10', '10.3', '11.10']) {
      expect(get(id).options.some((o) => o.special === 'WILD'), id).toBe(true);
      expect(get(id).options.some((o) => o.special === 'NSP'), id).toBe(false);
    }
    expect(get('9.2').options.find((o) => o.label === 'Unsure')?.special).toBe('UNSURE');
    expect(get('10.1').options.find((o) => o.label === 'Not sure')?.special).toBe('UNSURE');
    expect(get('4.10').options.at(-1)).toMatchObject({ special: 'PNS', value: null });
    // Special codes never carry a scale value.
    for (const it of items) for (const o of it.options) if (o.special) expect(o.value).toBeNull();
  });

  it('keeps evenly spaced values on ordered choice items, excluding special codes', () => {
    expect(get('2.17').options.map((o) => o.value)).toEqual([0, 0.25, 0.5, 0.75, 1, null]);
    expect(get('2.1').ordered).toBe(false); // CAT-NS is categorical
  });

  it('exposes only end anchors for bipolar scales (no invented wording)', () => {
    expect(get('3.7').anchors).toEqual(['Very gentle', 'Very direct']);
    expect(get('3.7').options.map((o) => o.label)).toEqual(['Very gentle', null, null, null, 'Very direct']);
    expect(get('D6').anchors).toEqual(['logic and facts', 'feelings and experience']);
    expect(get('D7').options.at(-1)?.special).toBe('NSP');
  });

  it('parses matrix rows with stable keys and attention checks', () => {
    expect(get('5.12').rows?.map((r) => r.key)).toEqual([
      'calm', 'reassure', 'space', 'direct', 'account', 'solution', 'understood',
    ]);
    expect(get('12.7').rows?.map((r) => r.key)).toEqual('abcdefghijklm'.split(''));
    expect(get('15.1').rows?.map((r) => r.key)).toEqual(['INT', 'PSY', 'AFF', 'VAL', 'CON', 'SPI', 'PN']);
    const attn61 = get('6.1').rows?.find((r) => r.key === 'attention');
    expect(attn61?.attentionCheckExpects).toBe('Moderately');
    expect(get('14.1').rows?.find((r) => r.key === 'attention')?.attentionCheckExpects).toBe('Important');
    expect(get('14.1').rows?.filter((r) => r.key !== 'attention')).toHaveLength(14);
  });

  it('splits the 15.2 confirmation into its two parts', () => {
    expect(get('15.2').parts?.map((p) => p.options.map((o) => o.label))).toEqual([
      ['Treat as firm boundaries', 'Review them first'],
      ['Still accurate', 'Change'],
    ]);
  });

  it('marks exclusive multi-select options', () => {
    const ex = get('13.1').options.filter((o) => o.exclusive).map((o) => o.label);
    expect(ex).toEqual(['None of these', 'Prefer not to answer']);
  });

  it('emits idempotent seed SQL with escaped quotes', () => {
    const sql = seedSql(items, '2.1', 'abc');
    expect(sql).toContain('ON CONFLICT (questionnaire_version_id, item_id) DO NOTHING');
    expect(sql).toContain("I''m happiest");
    expect(sql.match(/^\s+\('2\.1', /gm)).toHaveLength(147);
  });
});
