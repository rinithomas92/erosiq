// Milestone 5 against the real database: invite → accept → both finish → the row-locked completion gate
// produces exactly one result, visible to both participants only, with no raw answers in it.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asSystem, asUser, cleanup, closePools, hasDb, makeUser } from './helpers';

vi.mock('server-only', () => ({}));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');

type U = Awaited<ReturnType<typeof makeUser>>;

async function completeAssessment(u: U, seed: number) {
  const { ASSESSMENT_ITEMS, rowKeys } = await import('@/lib/assessment/flow');
  const { toDraftWrite } = await import('@/server/assessment/answers');
  const { writeDraft, submitDraft } = await import('@/server/db/queries/assessment');
  const batch: { key: string; value: string | string[] | null; text?: string; ms?: number }[] = [];
  for (const it of ASSESSMENT_ITEMS) {
    const pick = (n: number) => (seed + it.section + n) % n;
    if (it.format === 'MX') for (const r of rowKeys(it)) batch.push({ key: `${it.id}.${r}`, value: it.options[r === 'attention' ? 2 : pick(it.options.length)]!.code, ms: 2000 });
    else if (it.format === 'MS') batch.push({ key: it.id, value: [it.options[0]!.code] });
    else if (it.format === 'TXT') continue;
    else if (it.format === 'CONF') batch.push({ key: '15.2.key-facts', value: 'still-accurate' });
    else batch.push({ key: it.id, value: it.options[pick(Math.min(4, it.options.length))]!.code, ms: 2500 });
  }
  for (let i = 0; i < batch.length; i += 60) await writeDraft(u.id, u.versionId, toDraftWrite(batch.slice(i, i + 60)));
  expect(await submitDraft(u.id, u.versionId, { dropItems: [], confirmation: null })).toBe(true);
  await asUser(u.id, `update assessments set current_version_id = $1, status = 'COMPLETED' where user_id = $2`, [u.versionId, u.id]);
}

describe.skipIf(!hasDb)('sessions and the completion gate', () => {
  let a: U;
  let b: U;
  beforeAll(async () => {
    [a, b] = await Promise.all([makeUser('inviter'), makeUser('invitee')]);
  });
  afterAll(async () => {
    await cleanup();
    await closePools();
  });

  it('runs the whole connection and writes one derived result', async () => {
    const d = await import('@/server/domain/sessions');
    const { savePersonalQuestion } = await import('@/server/db/queries/custom-questions');
    const { toWrite } = await import('@/server/assessment/custom');
    await savePersonalQuestion(a.id, toWrite({ format: 'yes_no', text: 'Do you want to live abroad?', acceptable: 'yes', importance: 'important', isLimit: true }));

    const inv = await d.createInvite(a.id, 'Jamie');
    expect(inv.ok).toBe(true);
    if (!inv.ok) return;
    const token = inv.url.split('/i/')[1]!;
    expect(await d.previewInvite(token, null)).toMatchObject({ ok: true, inviterName: 'inviter' });
    expect(await d.acceptInvite(a.id, token)).toEqual({ ok: false, reason: 'own-invite' });
    expect(await d.acceptInvite(b.id, token)).toEqual({ ok: true, sessionId: inv.sessionId });
    // Single use: nobody else can claim it, and the landing page now shows "unavailable".
    expect(await d.previewInvite(token, null)).toEqual({ ok: false });

    await Promise.all([completeAssessment(a, 1), completeAssessment(b, 2)]);
    expect(await d.runCompletionGate(inv.sessionId)).toBe('not-ready'); // section 17 and custom answers missing

    for (const u of [a, b]) {
      const qs = (await d.questionsFor(u.id, inv.sessionId))!.questions;
      const custom = qs.filter((q) => q.kind === 'custom_question');
      expect(custom.length).toBe(u === b ? 1 : 0); // B answers A's question; A has none to answer
      const answers = qs.filter((q) => q.required).map((q) => ({ ref: q.ref, kind: q.kind, value: q.options[0]!.code }));
      const r = await d.saveSessionAnswers(u.id, inv.sessionId, answers);
      expect(r.ok).toBe(true);
    }

    // Everything is answered, but nothing runs until both people review and confirm.
    expect((await asSystem<{ state: string }>(`select state from sessions where id = $1`, [inv.sessionId])).rows[0]!.state).toBe('WAITING_FOR_ASSESSMENT');
    expect(await d.progressOf(a.id, inv.sessionId)).toEqual({ me: { assessment: true, confirmed: false }, partner: { assessment: true, confirmed: false } });
    expect(await d.confirmAssessment(a.id, inv.sessionId)).toEqual({ ok: true, results: false });
    expect(await d.confirmAssessment(a.id, inv.sessionId)).toEqual({ ok: false, reason: 'already' });
    // A confirmed part is frozen for this connection.
    expect(await d.saveSessionAnswers(a.id, inv.sessionId, [])).toEqual({ ok: false, reason: 'closed' });
    expect(await d.confirmAssessment(b.id, inv.sessionId)).toEqual({ ok: true, results: true });

    const s = await asSystem<{ state: string }>(`select state from sessions where id = $1`, [inv.sessionId]);
    expect(s.rows[0]!.state).toBe('RESULTS_READY');
    const results = await asSystem(`select * from results where session_id = $1`, [inv.sessionId]);
    expect(results.rowCount).toBe(1);
    expect((await asSystem(`select * from session_snapshots where session_id = $1`, [inv.sessionId])).rowCount).toBe(2);

    // Both participants see the derived columns; the full EngineResult is never selectable by the app role.
    for (const u of [a, b]) {
      const r = await asUser(u.id, `select pair_band, dimension_bands from results where session_id = $1`, [inv.sessionId]);
      expect(r.rowCount).toBe(1);
      const text = JSON.stringify(r.rows[0]);
      for (const bad of ['"O"', 'directions', 'facets', '"row"', 'answers']) expect(text).not.toContain(bad);
    }
    await expect(asUser(a.id, `select engine_result from results where session_id = $1`, [inv.sessionId])).rejects.toMatchObject({ code: '42501' });
    const outsider = await makeUser('outsider');
    expect((await asUser(outsider.id, `select 1 from results where session_id = $1`, [inv.sessionId])).rowCount).toBe(0);

    // Running the gate again changes nothing.
    expect(await d.runCompletionGate(inv.sessionId)).toBe('already');
    expect((await asSystem(`select 1 from results where session_id = $1`, [inv.sessionId])).rowCount).toBe(1);
    const ev = await asSystem<{ n: number }>(`select count(*)::int as n from events where name = 'result.ready'`);
    expect(ev.rows[0]!.n).toBeGreaterThan(0);
  });

  it('two people finishing at the same moment still produce one result', async () => {
    const d = await import('@/server/domain/sessions');
    const [x, y] = await Promise.all([makeUser('race-x'), makeUser('race-y')]);
    await Promise.all([completeAssessment(x, 3), completeAssessment(y, 4)]);
    const inv = await d.createInvite(x.id, null);
    if (!inv.ok) throw new Error('invite');
    await d.acceptInvite(y.id, inv.url.split('/i/')[1]!);
    // 17.3 = "No" reveals 10.4 and 10.5 (D-061), so each person answers in two rounds; the second rounds race.
    const answer = async (u: U) => {
      const qs = (await d.questionsFor(u.id, inv.sessionId))!.questions.filter((q) => q.required);
      return d.saveSessionAnswers(u.id, inv.sessionId, qs.map((q) => ({ ref: q.ref, kind: q.kind, value: q.options[1]!.code })));
    };
    await Promise.all([answer(x), answer(y)]);
    const [rx, ry] = await Promise.all([answer(x), answer(y)]);
    expect([rx, ry].every((r) => r.ok)).toBe(true);
    // Both confirm at the same moment: the gate still produces one result.
    const [cx, cy] = await Promise.all([d.confirmAssessment(x.id, inv.sessionId), d.confirmAssessment(y.id, inv.sessionId)]);
    expect([cx, cy].every((r) => r.ok)).toBe(true);
    expect([cx, cy].filter((r) => r.ok && r.results).length).toBeGreaterThanOrEqual(1);
    expect((await asSystem(`select 1 from results where session_id = $1`, [inv.sessionId])).rowCount).toBe(1);
  });

  it('a request by ErosIQ ID answers the same whether or not the ID exists', async () => {
    const d = await import('@/server/domain/sessions');
    const [p, q] = await Promise.all([makeUser('req-p'), makeUser('req-q')]);
    const qId = (await asSystem<{ eros_id: string }>(`select eros_id from profiles where user_id = $1`, [q.id])).rows[0]!.eros_id;
    expect(await d.requestById(p.id, qId)).toEqual({ ok: true });
    expect(await d.requestById(p.id, 'ER-00000')).toEqual({ ok: true });
    expect(await d.requestById(p.id, qId)).toEqual({ ok: true }); // duplicate active pair: same answer, no second session
    const rows = await asSystem<{ id: string }>(`select id from sessions where participant_a_id = $1`, [p.id]);
    expect(rows.rowCount).toBe(1);
    expect(await d.answerRequest(p.id, rows.rows[0]!.id, true)).toBe(false); // only the person asked can answer
    expect(await d.answerRequest(q.id, rows.rows[0]!.id, false)).toBe(true);
  });
});
