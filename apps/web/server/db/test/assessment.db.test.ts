// Milestone 4 against the real database: every option of every item saves through the autosave path
// (validation + owner-only writes under RLS), and a submitted version is frozen.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asUser, cleanup, closePools, expectPgError, hasDb, makeUser } from './helpers';

vi.mock('server-only', () => ({}));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');

type U = Awaited<ReturnType<typeof makeUser>>;

describe.skipIf(!hasDb)('assessment autosave and submit', () => {
  let u: U;
  beforeAll(async () => {
    u = await makeUser('autosave');
  });
  afterAll(async () => {
    await cleanup();
    await closePools();
  });

  it('saves every option of every item, row and confirmation part', async () => {
    const { ASSESSMENT_ITEMS, rowKeys } = await import('@/lib/assessment/flow');
    const { toDraftWrite } = await import('@/server/assessment/answers');
    const { writeDraft } = await import('@/server/db/queries/assessment');
    const failures: string[] = [];
    let n = 0;
    for (const it of ASSESSMENT_ITEMS) {
      const batches: { key: string; value: string | string[] | null; text?: string; ms?: number }[] = [];
      if (it.format === 'MX') for (const r of rowKeys(it)) for (const o of it.options) batches.push({ key: `${it.id}.${r}`, value: o.code, ms: 1500 });
      else if (it.format === 'CONF') for (const p of it.parts ?? []) for (const o of p.options) batches.push({ key: `${it.id}.${p.key}`, value: o.code });
      else if (it.format === 'TXT') batches.push({ key: it.id, value: null, text: 'Something private' });
      else if (it.format === 'MS') for (const o of it.options) batches.push({ key: it.id, value: [o.code], ms: 900 });
      else for (const o of it.options) batches.push({ key: it.id, value: o.code, ms: 2100 });
      for (const b of batches) {
        try {
          await writeDraft(u.id, u.versionId, toDraftWrite([b]));
          n++;
        } catch (e) {
          failures.push(`${b.key}=${JSON.stringify(b.value)}: ${(e as Error).message}`);
        }
      }
    }
    expect(failures).toEqual([]);
    expect(n).toBeGreaterThan(500);
  });

  it('saves a realistic batch in one go, as the editor sends it', async () => {
    const { toDraftWrite } = await import('@/server/assessment/answers');
    const { writeDraft } = await import('@/server/db/queries/assessment');
    await writeDraft(
      u.id,
      u.versionId,
      toDraftWrite([
        { key: '2.1', value: 'practical-solutions', ms: 3000 },
        { key: '2.17', value: 'NSP', ms: 2000 },
        { key: '3.7', value: 'p3', ms: 1000 },
        { key: '8.8', value: 'WILD', ms: 1000 },
        { key: '9.1', value: 'PNS', ms: 1000 },
        { key: '10.3', value: 'WILD', ms: 1000 },
        { key: '15.1.PN', value: 'essential' },
        { key: '12.7.g', value: 'very-important' },
      ]),
    );
    const r = await asUser<{ item_id: string; code: string | null }>(u.id, `select item_id, code from responses where assessment_version_id = $1 and item_id in ('2.17','8.8','9.1')`, [u.versionId]);
    expect(Object.fromEntries(r.rows.map((x) => [x.item_id, x.code]))).toEqual({ '2.17': 'NSP', '8.8': 'WILD', '9.1': 'PNS' });
  });

  it('freezes a submitted version: autosave is refused and rows cannot change', async () => {
    const { submitDraft, writeDraft, DraftClosedError } = await import('@/server/db/queries/assessment');
    const { toDraftWrite } = await import('@/server/assessment/answers');
    expect(await submitDraft(u.id, u.versionId, { dropItems: ['11.10'], confirmation: 'FIRM' })).toBe(true);
    await expect(writeDraft(u.id, u.versionId, toDraftWrite([{ key: '1.1', value: 'agree' }]))).rejects.toBeInstanceOf(DraftClosedError);
    await expectPgError(asUser(u.id, `update responses set value = '"disagree"' where assessment_version_id = $1 and item_id = '1.1'`, [u.versionId]), 'EQ001');
    const gone = await asUser(u.id, `select 1 from responses where assessment_version_id = $1 and item_id = '11.10'`, [u.versionId]);
    expect(gone.rowCount).toBe(0);
    const nn = await asUser<{ confirmation: string }>(u.id, `select confirmation from boundary_declarations where assessment_version_id = $1 and severity = 'NON_NEGOTIABLE'`, [u.versionId]);
    expect(nn.rows.every((x) => x.confirmation === 'FIRM')).toBe(true);
  });
});
