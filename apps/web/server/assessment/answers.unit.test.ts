import { randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

beforeAll(() => {
  process.env.FIELD_ENCRYPTION_KEY_V1 = randomBytes(32).toString('base64');
  process.env.FIELD_ENCRYPTION_KEY_CURRENT = '1';
});

const load = () => import('./answers');

describe('autosave validation against the item bank', () => {
  it('splits matrix and confirmation keys on known item ids', async () => {
    const { parseKey } = await load();
    expect(parseKey('12.7.a')).toEqual({ itemId: '12.7', rowKey: 'a' });
    expect(parseKey('14.1.10')).toEqual({ itemId: '14.1', rowKey: '10' });
    expect(parseKey('15.2.key-facts')).toEqual({ itemId: '15.2', rowKey: 'key-facts' });
    expect(parseKey('1.1')).toEqual({ itemId: '1.1', rowKey: '' });
    expect(parseKey('17.4')).toBeNull(); // session-only
    expect(parseKey('99.1')).toBeNull();
  });

  it('stores option codes, marks special codes, and routes 15.1 and 12.7 to their tables', async () => {
    const { toDraftWrite } = await load();
    const w = toDraftWrite([
      { key: '1.1', value: 'agree', ms: 1200 },
      { key: '2.17', value: 'NSP' },
      { key: '15.1.INT', value: 'essential' },
      { key: '12.7.a', value: 'non-negotiable' },
    ]);
    expect(w.upserts).toEqual([
      { itemId: '1.1', rowKey: '', value: 'agree', code: null, valueEnc: null, keyVersion: null, responseMs: 1200 },
      { itemId: '2.17', rowKey: '', value: 'NSP', code: 'NSP', valueEnc: null, keyVersion: null, responseMs: null },
    ]);
    expect(w.priorities).toEqual({ INT: 'essential' });
    expect(w.boundaries).toEqual({ a: 'NON_NEGOTIABLE' });
    // a new non-negotiable invalidates the 15.2 confirmation
    expect(w.deletes).toEqual([{ itemId: '15.2', rowKey: 'non-negotiables' }]);
  });

  it('refuses unknown options, rows and exclusive combinations', async () => {
    const { toDraftWrite, InvalidAnswer } = await load();
    expect(() => toDraftWrite([{ key: '1.1', value: 'very-much' }])).toThrow(InvalidAnswer);
    expect(() => toDraftWrite([{ key: '14.1.99', value: 'important' }])).toThrow(InvalidAnswer);
    expect(() => toDraftWrite([{ key: '13.1', value: ['none-of-these', 'repeated-lying'] }])).toThrow(InvalidAnswer);
    expect(() => toDraftWrite([{ key: '1.1.x', value: 'agree' }])).toThrow(InvalidAnswer);
  });

  it('encrypts free text and never stores it in the clear', async () => {
    const { toDraftWrite, toAnswers } = await load();
    const w = toDraftWrite([{ key: '16.1', value: null, text: 'Kindness on hard days' }]);
    const r = w.upserts[0]!;
    expect(r.value).toBeNull();
    expect(r.valueEnc).not.toContain('Kindness');
    expect(toAnswers({ responses: [{ ...r }], priorities: {}, boundaries: [] })['16.1']).toEqual({ text: 'Kindness on hard days' });
  });

  it('turns a null value into a delete', async () => {
    const { toDraftWrite } = await load();
    expect(toDraftWrite([{ key: '1.1', value: null }]).deletes).toEqual([{ itemId: '1.1', rowKey: '' }]);
    expect(toDraftWrite([{ key: '15.1.PN', value: null }]).priorities).toEqual({ PN: null });
  });
});
