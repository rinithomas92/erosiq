// Proves the database itself enforces the privacy rules, even if application code has a bug
// (technical architecture - mvp.md, Testing strategy "Database": "RLS denies cross-user reads under the
// erosiq_app role; immutability triggers fire"). Requires `pnpm db:up && pnpm db:migrate && pnpm db:seed`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asAuth, asSystem, asUser, cleanup, closePools, expectPgError, hasDb, makeUser, run } from './helpers';

type U = Awaited<ReturnType<typeof makeUser>>;

describe.skipIf(!hasDb)('database security', () => {
  let a: U;
  let b: U;
  let c: U;
  let sessionId: string;

  beforeAll(async () => {
    [a, b, c] = await Promise.all([makeUser('alex'), makeUser('jamie'), makeUser('riley')]);
    for (const u of [a, b]) {
      await asUser(u.id, `insert into responses (assessment_version_id, user_id, item_id, value) values ($1, $2, '1.1', '"agree"')`, [u.versionId, u.id]);
      await asUser(u.id, `insert into priority_profiles (assessment_version_id, user_id, ratings) values ($1, $2, '{"INT":"essential"}')`, [u.versionId, u.id]);
      await asUser(u.id, `insert into boundary_declarations (assessment_version_id, user_id, row_key, severity) values ($1, $2, 'a', 'NON_NEGOTIABLE')`, [u.versionId, u.id]);
    }
    const s = await asSystem<{ id: string }>(`insert into sessions (participant_a_id, participant_b_id) values ($1, $2) returning id`, [a.id, b.id]);
    sessionId = s.rows[0]!.id;
  });

  afterAll(async () => {
    await cleanup();
    await closePools();
  });

  describe('row-level security under erosiq_app', () => {
    it('shows a person only their own answers, priorities and boundaries', async () => {
      for (const table of ['responses', 'priority_profiles', 'boundary_declarations', 'assessment_versions', 'assessments']) {
        const own = await asUser(a.id, `select user_id from ${table} where user_id like $1`, [`${run}-%`]);
        expect(own.rows.map((r) => r.user_id), table).toEqual(own.rows.map(() => a.id));
        expect(own.rowCount, table).toBeGreaterThan(0);
      }
    });

    it('returns nothing at all without an identity', async () => {
      const r = await asUser(null, `select * from responses`);
      expect(r.rowCount).toBe(0);
    });

    it('never lets a partner read the other person’s profile details', async () => {
      const r = await asUser(a.id, `select user_id from profiles where user_id = $1`, [b.id]);
      expect(r.rowCount).toBe(0);
    });

    it('shows a partner only first name, avatar and optional photo via profile_cards, and only within a shared session', async () => {
      const partner = await asUser(a.id, `select * from profile_cards where user_id = $1`, [b.id]);
      expect(partner.rows).toEqual([expect.objectContaining({ user_id: b.id, first_name: 'jamie' })]);
      // Never date of birth, gender or orientation (D-011); the photo is optional (D-075).
      expect(Object.keys(partner.rows[0]!).sort()).toEqual(['avatar_key', 'eros_id', 'first_name', 'photo_key', 'user_id']);
      const stranger = await asUser(a.id, `select * from profile_cards where user_id = $1`, [c.id]);
      expect(stranger.rowCount).toBe(0);
    });

    it('rejects writing a row on someone else’s behalf', async () => {
      // RLS WITH CHECK on its own (consents has no ownership trigger).
      await expectPgError(
        asUser(a.id, `insert into consents (user_id, kind, document_version, granted) values ($1, 'terms', 'v1', true)`, [b.id]),
        '42501',
      );
      // On version-owned tables the ownership trigger runs first (BEFORE triggers precede RLS checks).
      await expectPgError(
        asUser(a.id, `insert into responses (assessment_version_id, user_id, item_id, value) values ($1, $2, '1.2', '"agree"')`, [b.versionId, b.id]),
        'EQ003',
      );
      // Own user_id but someone else's version: caught by the ownership trigger.
      await expectPgError(
        asUser(a.id, `insert into responses (assessment_version_id, user_id, item_id, value) values ($1, $2, '1.2', '"agree"')`, [b.versionId, a.id]),
        'EQ003',
      );
    });

    it('keeps snapshots, webhooks, audit log and auth tables out of the app role entirely', async () => {
      for (const t of ['session_snapshots', 'webhook_events', 'audit_log', '"user"', '"session"', 'account', 'verification']) {
        await expectPgError(asUser(a.id, `select 1 from ${t} limit 1`), '42501');
      }
    });

    it('lets participants read their session but never change its state', async () => {
      expect((await asUser(a.id, `select id from sessions where id = $1`, [sessionId])).rowCount).toBe(1);
      expect((await asUser(c.id, `select id from sessions where id = $1`, [sessionId])).rowCount).toBe(0);
      await expectPgError(asUser(a.id, `update sessions set state = 'CANCELLED' where id = $1`, [sessionId]), '42501');
    });

    it('lets the app write analytics events but never read them', async () => {
      await asUser(a.id, `insert into events (name, session_state) values ('test.event', 'JOINED')`);
      await expectPgError(asUser(a.id, `select * from events`), '42501');
      await expectPgError(asUser(a.id, `insert into events (name) values ('Free text answer here!')`), '23514');
    });
  });

  describe('immutability and integrity triggers', () => {
    it('blocks under-18 profiles (18+ gate)', async () => {
      const young = new Date();
      young.setFullYear(young.getFullYear() - 17);
      await expectPgError(
        asUser(c.id, `update profiles set date_of_birth = $2 where user_id = $1`, [c.id, young.toISOString().slice(0, 10)]),
        'EQ018',
      );
    });

    it('never changes an ErosIQ ID once issued', async () => {
      await expectPgError(asUser(c.id, `update profiles set eros_id = 'ER-ZZZZZ' where user_id = $1`, [c.id]), 'EQ001');
    });

    it('freezes a submitted assessment version and everything in it — even for the system role', async () => {
      await asUser(c.id, `insert into responses (assessment_version_id, user_id, item_id, value) values ($1, $2, '1.1', '"agree"')`, [c.versionId, c.id]);
      await asUser(c.id, `update assessment_versions set status = 'SUBMITTED' where id = $1`, [c.versionId]);
      const v = await asUser<{ submitted_at: Date | null }>(c.id, `select submitted_at from assessment_versions where id = $1`, [c.versionId]);
      expect(v.rows[0]!.submitted_at).toBeInstanceOf(Date);
      await expectPgError(asUser(c.id, `update responses set value = '"disagree"' where assessment_version_id = $1`, [c.versionId]), 'EQ001');
      await expectPgError(
        asUser(c.id, `insert into responses (assessment_version_id, user_id, item_id, value) values ($1, $2, '1.2', '"agree"')`, [c.versionId, c.id]),
        'EQ001',
      );
      await expectPgError(asSystem(`delete from responses where assessment_version_id = $1`, [c.versionId]), 'EQ001');
      await expectPgError(asSystem(`update assessment_versions set status = 'IN_PROGRESS' where id = $1`, [c.versionId]), 'EQ001');
    });

    it('never edits questionnaire content', async () => {
      await expectPgError(asSystem(`update items set stage = 'Core' where questionnaire_version_id = '2.1' and item_id = '1.1'`), 'EQ001');
      await expectPgError(asSystem(`delete from questionnaire_versions where id = '2.1'`), 'EQ001');
    });

    it('freezes scoring config once approved and allows only one live version', async () => {
      const id = `9.9.9-${run}`;
      await asSystem(`insert into scoring_versions (id, config, config_sha256) values ($1, '{"lambda":0.5}', 'x')`, [id]);
      await asSystem(`update scoring_versions set config = '{"lambda":0.6}' where id = $1`, [id]); // draft: allowed
      await expectPgError(asSystem(`update scoring_versions set status = 'approved' where id = $1`, [id]), 'EQ002'); // no approver
      await asSystem(`update scoring_versions set status = 'approved', approved_by = $2, approved_at = now() where id = $1`, [id, a.id]);
      await expectPgError(asSystem(`update scoring_versions set config = '{"lambda":1}' where id = $1`, [id]), 'EQ001');
      await expectPgError(asSystem(`update scoring_versions set status = 'draft' where id = $1`, [id]), 'EQ002');
      await expectPgError(asSystem(`delete from scoring_versions where id = $1`, [id]), 'EQ001');
    });

    it('refuses illegal session state jumps and early report unlocks', async () => {
      await expectPgError(asSystem(`update sessions set state = 'RESULTS_READY' where id = $1`, [sessionId]), 'EQ002');
      await expectPgError(asSystem(`insert into sessions (participant_a_id, state) values ($1, 'RESULTS_READY')`, [c.id]), 'EQ002');
      await expectPgError(asSystem(`update sessions set report_state = 'GENERATING' where id = $1`, [sessionId]), 'EQ002');
    });

    it('allows only one active session per unordered pair', async () => {
      await expectPgError(asSystem(`insert into sessions (participant_a_id, participant_b_id) values ($1, $2)`, [b.id, a.id]), '23505');
    });

    it('caps personal custom questions at five', async () => {
      const insert = () =>
        asUser(c.id, `insert into custom_questions (owner_id, scope, lineage_id, text_enc, key_version, format, importance) values ($1, 'personal', gen_random_uuid(), 'enc', 1, 'yes_no', 0.5)`, [c.id]);
      for (let i = 0; i < 5; i++) await insert();
      await expectPgError(insert(), 'EQ004');
      await expectPgError(asUser(c.id, `update custom_questions set importance = 1 where owner_id = $1`, [c.id]), 'EQ001');
    });
  });

  describe('results, reports and payments end to end', () => {
    let resultId: string;

    beforeAll(async () => {
      for (const u of [a, b]) await asUser(u.id, `update assessment_versions set status = 'SUBMITTED' where id = $1`, [u.versionId]);
      for (const st of ['WAITING_FOR_JOIN', 'JOINED', 'WAITING_FOR_ASSESSMENT']) {
        await asSystem(`update sessions set state = $2 where id = $1`, [sessionId, st]);
      }
      // B's private answers to section 17 for this session.
      await asUser(b.id, `insert into session_custom_answers (session_id, answerer_id, kind, question_ref, value) values ($1, $2, 'section_17', '17.7', '"agree"')`, [sessionId, b.id]);
    });

    it('keeps section 17 and custom answers visible only to whoever gave them', async () => {
      expect((await asUser(a.id, `select * from session_custom_answers where session_id = $1`, [sessionId])).rowCount).toBe(0);
      expect((await asUser(b.id, `select * from session_custom_answers where session_id = $1`, [sessionId])).rowCount).toBe(1);
      await expectPgError(
        asUser(c.id, `insert into session_custom_answers (session_id, answerer_id, kind, question_ref, value) values ($1, $2, 'section_17', '17.7', '"agree"')`, [sessionId, c.id]),
        '42501',
      );
    });

    it('writes results only during ANALYZING, from both snapshots, and never changes them', async () => {
      const scoring = `4.0.0-${run}`;
      await asSystem(`insert into scoring_versions (id, config, config_sha256) values ($1, '{}', 'x')`, [scoring]);
      const snap = async (u: U) =>
        (
          await asSystem<{ id: string }>(
            `insert into session_snapshots (session_id, participant_id, assessment_version_id, priorities, boundaries, custom_questions) values ($1, $2, $3, '{}', '[]', '[]') returning id`,
            [sessionId, u.id, u.versionId],
          )
        ).rows[0]!.id;
      const [sa, sb] = [await snap(a), await snap(b)];
      await expectPgError(
        asSystem(`insert into session_snapshots (session_id, participant_id, assessment_version_id, priorities, boundaries, custom_questions) values ($1, $2, $3, '{}', '[]', '[]')`, [sessionId, c.id, c.versionId]),
        'EQ003',
      );
      const insertResult = () =>
        asSystem<{ id: string }>(
          `insert into results (session_id, engine_result, pair_band, balance_band, dimension_bands, has_consideration, questionnaire_version_id, scoring_version_id, engine_build, snapshot_a_id, snapshot_b_id)
           values ($1, '{"O_ab":0.825,"O_ba":0.88}', 'Strong alignment', 'Somewhat uneven', '{}', false, '2.1', $2, 'test', $3, $4) returning id`,
          [sessionId, scoring, sa, sb],
        );
      await asSystem(`update sessions set state = 'READY_FOR_ANALYSIS' where id = $1`, [sessionId]);
      await expectPgError(insertResult(), 'EQ002');
      await asSystem(`update sessions set state = 'ANALYZING' where id = $1`, [sessionId]);
      resultId = (await insertResult()).rows[0]!.id;
      await expectPgError(insertResult(), '23505'); // one result per session, even under a race
      await expectPgError(asSystem(`update results set pair_band = 'Some alignment' where id = $1`, [resultId]), 'EQ001');
    });

    it('hides results until RESULTS_READY, then shows bands but never the directional scores', async () => {
      expect((await asUser(a.id, `select pair_band from results where session_id = $1`, [sessionId])).rowCount).toBe(0);
      await asSystem(`update sessions set state = 'RESULTS_READY' where id = $1`, [sessionId]);
      for (const u of [a, b]) {
        const r = await asUser(u.id, `select pair_band, balance_band from results where session_id = $1`, [sessionId]);
        expect(r.rows).toEqual([{ pair_band: 'Strong alignment', balance_band: 'Somewhat uneven' }]);
      }
      expect((await asUser(c.id, `select pair_band from results where session_id = $1`, [sessionId])).rowCount).toBe(0);
      await expectPgError(asUser(a.id, `select engine_result from results where session_id = $1`, [sessionId]), '42501');
      await expectPgError(asUser(a.id, `select * from results where session_id = $1`, [sessionId]), '42501');
    });

    it('creates and shows reports only after a payment entitlement', async () => {
      await expectPgError(asSystem(`insert into reports (session_id, owner_id, copy_ids, copy_version) values ($1, $2, '[]', '1')`, [sessionId, a.id]), 'EQ005');
      await expectPgError(asSystem(`update sessions set report_state = 'GENERATING' where id = $1`, [sessionId]), 'EQ005');
      const order = await asSystem<{ id: string }>(
        `insert into payment_orders (razorpay_order_id, session_id, payer_id, amount_paise, status) values ($1, $2, $3, 29900, 'paid') returning id`,
        [`order_${run}`, sessionId, b.id],
      );
      await asSystem(`insert into payment_entitlements (session_id, order_id) values ($1, $2)`, [sessionId, order.rows[0]!.id]);
      // A second payment for the same pair can never create a second entitlement.
      const dup = await asSystem<{ id: string }>(
        `insert into payment_orders (razorpay_order_id, session_id, payer_id, amount_paise) values ($1, $2, $3, 29900) returning id`,
        [`order2_${run}`, sessionId, a.id],
      );
      await expectPgError(asSystem(`insert into payment_entitlements (session_id, order_id) values ($1, $2)`, [sessionId, dup.rows[0]!.id]), '23505');
      await asSystem(`update sessions set report_state = 'GENERATING' where id = $1`, [sessionId]);
      for (const u of [a, b]) {
        await asSystem(`insert into reports (session_id, owner_id, copy_ids, copy_version) values ($1, $2, '["OVR-01"]', '1')`, [sessionId, u.id]);
      }
      const mine = await asUser(a.id, `select owner_id from reports where session_id = $1`, [sessionId]);
      expect(mine.rows).toEqual([{ owner_id: a.id }]); // each person reads only their own report
      // Payer sees their order; the partner sees only that the pair is unlocked.
      expect((await asUser(a.id, `select id from payment_orders where razorpay_order_id = $1`, [`order_${run}`])).rowCount).toBe(0);
      expect((await asUser(a.id, `select session_id from payment_entitlements where session_id = $1`, [sessionId])).rowCount).toBe(1);
      await expectPgError(asUser(a.id, `insert into payment_entitlements (session_id, order_id) values ($1, $2)`, [sessionId, dup.rows[0]!.id]), '42501');
    });

    it('lets only the deletion routine remove frozen records', async () => {
      await expectPgError(asSystem(`delete from results where id = $1`, [resultId]), 'EQ001');
      await expectPgError(asSystem(`delete from payment_entitlements where session_id = $1`, [sessionId]), 'EQ001');
      await expectPgError(asAuth(`delete from profiles where user_id = $1`, [a.id]), '42501');
    });
  });
});
