// Couple report v2 against the real database: one Together row and one private row each are written when the
// session is paid, are readable only by the right people (a stranger sees nothing), and never change.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asSystem, asUser, cleanup, closePools, expectPgError, hasDb, makeUser } from './helpers';
import { pairWithResult } from './flow';

vi.mock('server-only', () => ({}));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');

describe.skipIf(!hasDb)('couple report v2 storage', () => {
  beforeAll(() => {
    delete process.env.PAYMENTS_MODE;
    process.env.PAYMENTS_ENABLED = 'false'; // closed beta: unlocking is free, reports are still generated
    process.env.COUPLE_REPORT_V2 = '1';
  });
  afterAll(async () => {
    delete process.env.COUPLE_REPORT_V2;
    await cleanup();
    await closePools();
  });

  it('writes one couple row and two private rows, read by the right people only', async () => {
    const p = await import('@/server/domain/payments');
    const { a, b, sessionId } = await pairWithResult('couple');
    // Nothing exists before the bill is paid.
    expect((await asSystem(`select 1 from couple_reports where session_id = $1`, [sessionId])).rowCount).toBe(0);
    expect(await p.createPaymentOrder(a.id, sessionId)).toEqual({ state: 'unlocked' });

    expect((await asSystem(`select 1 from couple_reports where session_id = $1`, [sessionId])).rowCount).toBe(1);
    expect((await asSystem(`select 1 from private_reports where session_id = $1`, [sessionId])).rowCount).toBe(2);

    const stranger = await makeUser('couple-stranger');
    for (const u of [a, b]) {
      expect((await asUser(u.id, `select 1 from couple_reports where session_id = $1`, [sessionId])).rowCount).toBe(1);
      const own = await asUser<{ owner_id: string }>(u.id, `select owner_id from private_reports where session_id = $1`, [sessionId]);
      expect(own.rows.map((r) => r.owner_id)).toEqual([u.id]);
    }
    expect((await asUser(stranger.id, `select 1 from couple_reports where session_id = $1`, [sessionId])).rowCount).toBe(0);
    expect((await asUser(stranger.id, `select 1 from private_reports where session_id = $1`, [sessionId])).rowCount).toBe(0);

    // Stamped with versions, and the Together payload is the same row for both people.
    const row = await asSystem<{ template_version: string; copy_version: string; illustration_version: string }>(
      `select template_version, copy_version, illustration_version from couple_reports where session_id = $1`,
      [sessionId],
    );
    expect(row.rows[0]!.template_version).toMatch(/^couple-/);
    expect(row.rows[0]!.copy_version).toBeTruthy();
    expect(row.rows[0]!.illustration_version).toBeTruthy();
  });

  it('keeps the rows immutable', async () => {
    const p = await import('@/server/domain/payments');
    const { a, sessionId } = await pairWithResult('couple-imm');
    await p.createPaymentOrder(a.id, sessionId);
    await expectPgError(asSystem(`update couple_reports set payload = '{}'::jsonb where session_id = $1`, [sessionId]), 'EQ001');
    await expectPgError(asSystem(`delete from private_reports where session_id = $1`, [sessionId]), 'EQ001');
  });

  it('answers each person with their own payload shape and no leakage of the partner’s sentinels', async () => {
    const p = await import('@/server/domain/payments');
    const { a, b, sessionId } = await pairWithResult('couple-shape');
    await p.createPaymentOrder(a.id, sessionId);
    const read = async (uid: string) => (await asUser<{ payload: Record<string, unknown> }>(uid, `select payload from private_reports where session_id = $1`, [sessionId])).rows[0]!.payload;
    const [pa, pb] = [await read(a.id), await read(b.id)];
    expect(Object.keys(pa).sort()).toEqual(Object.keys(pb).sort());
    expect(pa.viewer).toBe('A');
    expect(pb.viewer).toBe('B');
    const couple = JSON.stringify((await asUser<{ payload: unknown }>(a.id, `select payload from couple_reports where session_id = $1`, [sessionId])).rows[0]!.payload);
    expect(couple).not.toContain('"weights"');
    expect(couple).not.toContain('"partnerNeeds":{"rows"');
  });
});
