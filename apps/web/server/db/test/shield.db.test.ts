// ErosShield against the real database: gating, rate limits kept in Postgres, OTP rules, risk rules, privacy of reports, the
// append-only audit log, and retention. Requires `pnpm db:up && pnpm db:migrate`.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asAuth, asSystem, asUser, cleanup, closePools, expectPgError, hasDb, makeUser, run } from './helpers';

vi.mock('server-only', () => ({}));
vi.mock('@/server/notify/email', () => ({ sendOtpEmail: async () => {}, sendStatusEmail: async () => {}, sendResetEmail: async () => {} }));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');
process.env.SHIELD_HASH_KEY = 'db-test-shield-key';

type U = Awaited<ReturnType<typeof makeUser>>;
const sig = { ipHash: null, deviceHash: null, ip: null as string | null };

/** The person's reviewer role is set directly: roles are assigned in the database. */
const makeReviewer = async (name: string) => {
  const u = await makeUser(name);
  await asAuth(`update "user" set role = 'reviewer' where id = $1`, [u.id]);
  return u;
};

describe.skipIf(!hasDb)('ErosShield: database rules', () => {
  let a: U;
  let b: U;
  let stranger: U;

  beforeAll(async () => {
    [a, b, stranger] = await Promise.all([makeUser('alex'), makeUser('jamie'), makeUser('riley')]);
    await asSystem(`insert into sessions (participant_a_id, participant_b_id) values ($1, $2)`, [a.id, b.id]);
  });
  afterAll(async () => {
    await cleanup();
    await asSystem(`delete from shield_flagged_identifiers where category like $1`, [`%${run}%`]);
    await asSystem(`delete from rate_limit where key like 'shield-%'`).catch(() => {});
    await closePools();
  });

  describe('row-level security', () => {
    it('shows a person only their own ErosShield row', async () => {
      const mine = await asUser(a.id, `select user_id from shield_profiles where user_id like $1`, [`${run}-%`]);
      expect(mine.rows.map((r) => r.user_id)).toEqual([a.id]);
      expect((await asUser(null, `select user_id from shield_profiles`)).rowCount).toBe(0);
    });

    it('keeps phone/email hashes, the selfie fingerprint and the sign-up signals out of reach of the person’s own request', async () => {
      for (const col of ['phone_hash', 'email_hash', 'selfie_signature', 'signup_ip_hash', 'device_hash', 'reviewer_approved_at']) {
        await expectPgError(asUser(a.id, `select ${col} from shield_profiles where user_id = $1`, [a.id]), '42501');
      }
    });

    it('lets a person read nothing at all from reports, blocks, cases, appeals, risk, audit, codes and challenges', async () => {
      for (const t of ['shield_reports', 'shield_blocks', 'shield_review_cases', 'shield_appeals', 'shield_risk_assessments', 'shield_audit_log', 'shield_otp_challenges', 'shield_liveness_challenges', 'shield_attempts', 'shield_flagged_identifiers', 'shield_video_intros']) {
        await expectPgError(asUser(a.id, `select * from ${t}`), '42501');
      }
    });

    it('shows a partner only yes/no badges (never data) and a stranger nothing', async () => {
      const r = await asUser(a.id, `select * from shield_badges where user_id = $1`, [b.id]);
      expect(r.rows).toEqual([{ user_id: b.id, passed: true, phone_verified: true, live_person_verified: true, identity_verified: false }]);
      expect(Object.keys(r.rows[0]!).sort()).toEqual(['identity_verified', 'live_person_verified', 'passed', 'phone_verified', 'user_id']);
      expect((await asUser(a.id, `select * from shield_badges where user_id = $1`, [stranger.id])).rowCount).toBe(0);
    });

    it('refuses writes from a person’s own request', async () => {
      await expectPgError(asUser(a.id, `update shield_profiles set level = 'PASSED' where user_id = $1`, [a.id]), '42501');
      await expectPgError(asUser(a.id, `insert into shield_reports (reporter_id, reported_id, category) values ($1, $2, 'HARASSMENT')`, [a.id, b.id]), '42501');
    });
  });

  describe('PASSED needs the layers on the row', () => {
    it('refuses PASSED without phone, email and a live-person check (or an ID, or a reviewer)', async () => {
      const u = await makeUser('c1', { shield: false });
      await asSystem(`insert into shield_profiles (user_id, level) values ($1, 'IN_PROGRESS')`, [u.id]);
      await expectPgError(asSystem(`update shield_profiles set level = 'PASSED' where user_id = $1`, [u.id]), 'EQ002');
      await asSystem(`update shield_profiles set phone_verified_at = now(), email_verified_at = now() where user_id = $1`, [u.id]);
      await expectPgError(asSystem(`update shield_profiles set level = 'PASSED' where user_id = $1`, [u.id]), 'EQ002');
      await asSystem(`update shield_profiles set liveness_passed_at = now(), level = 'PASSED' where user_id = $1`, [u.id]);
    });
    it('accepts a verified ID or a reviewer approval in place of the live selfie, but never in place of the phone or email', async () => {
      const u = await makeUser('c2', { shield: false });
      await asSystem(`insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at) values ($1, 'IN_PROGRESS', now(), now())`, [u.id]);
      await asSystem(`update shield_profiles set id_outcome = 'VERIFIED', level = 'PASSED' where user_id = $1`, [u.id]);
      const v = await makeUser('c3', { shield: false });
      await asSystem(`insert into shield_profiles (user_id, level, phone_verified_at, reviewer_approved_at) values ($1, 'IN_PROGRESS', now(), now())`, [v.id]);
      await expectPgError(asSystem(`update shield_profiles set level = 'PASSED' where user_id = $1`, [v.id]), 'EQ002'); // no email
    });
  });

  describe('the audit log is append-only', () => {
    it('lets the system role add and read entries, and never change or remove one', async () => {
      const r = await asSystem<{ id: string }>(`insert into shield_audit_log (actor_id, action, target_user_id, reason) values ($1, 'test_entry', $2, 'because') returning id`, [a.id, b.id]);
      const id = r.rows[0]!.id;
      expect((await asSystem(`select 1 from shield_audit_log where id = $1`, [id])).rowCount).toBe(1);
      await expectPgError(asSystem(`update shield_audit_log set reason = 'changed' where id = $1`, [id]), '42501'); // no grant at all
      await expectPgError(asSystem(`delete from shield_audit_log where id = $1`, [id]), '42501');
      await expectPgError(asSystem(`delete from shield_audit_log where id = $1`, [id], true), '42501'); // not even the deletion routine
    });
  });

  describe('gating (domain)', () => {
    it('blocks a session answer until BOTH people have passed, and lets it through once they have', async () => {
      const d = await import('@/server/domain/sessions');
      const x = await makeUser('gx');
      const y = await makeUser('gy', { shield: false });
      const inv = await d.createInvite(x.id, null);
      if (!inv.ok) throw new Error('invite');
      await d.acceptInvite(y.id, inv.url.split('/i/')[1]!);
      const q = (await d.questionsFor(x.id, inv.sessionId))!.questions.filter((z) => z.required).slice(0, 1);
      const answer = () => d.saveSessionAnswers(x.id, inv.sessionId, q.map((z) => ({ ref: z.ref, kind: z.kind, value: z.options[0]!.code })));
      expect(await answer()).toEqual({ ok: false, reason: 'closed' }); // partner not yet passed
      expect(await d.confirmAssessment(x.id, inv.sessionId)).toEqual({ ok: false, reason: 'closed' });
      await asSystem(
        `insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, liveness_passed_at, passed_at) values ($1, 'PASSED', now(), now(), now(), now())`,
        [y.id],
      );
      if (q.length) expect((await answer()).ok).toBe(true);
    });

    it('isShieldPassed reflects the level through the person’s own request', async () => {
      const g = await import('@/server/domain/shield-gate');
      expect(await g.isShieldPassed(a.id)).toBe(true);
      const u = await makeUser('gz', { shield: false });
      expect(await g.isShieldPassed(u.id)).toBe(false);
    });
  });

  describe('OTP: expiry, attempt limits, cooldown, single use, rate limits in Postgres', () => {
    async function fresh(name: string) {
      const u = await makeUser(name, { shield: false });
      await asAuth(`update "user" set phone_number = $2 where id = $1`, [u.id, `+9198${Math.floor(10_000_000 + Math.random() * 89_999_999)}`]);
      const d = await import('@/server/domain/shield');
      await d.startShield(u.id, sig);
      return { u, d };
    }
    async function lastCode(userId: string): Promise<string> {
      // The dev adapter wrote the code to the local sink; read it back through the sink path.
      const { readFile } = await import('node:fs/promises');
      const path = await import('node:path');
      const phone = (await asAuth<{ phone_number: string }>(`select phone_number from "user" where id = $1`, [userId])).rows[0]!.phone_number;
      const j = JSON.parse(await readFile(path.join(process.cwd(), '.scratch', 'shield-otp', `${phone.replace(/\D/g, '')}.json`), 'utf8')) as { code: string };
      return j.code;
    }

    it('accepts the right code once, and a second use of it fails', async () => {
      const { u, d } = await fresh('otp1');
      expect((await d.sendOtp(u.id, 'phone', null, sig)).ok).toBe(true);
      const code = await lastCode(u.id);
      expect((await d.verifyOtp(u.id, 'phone', code, null)).ok).toBe(true);
      expect(await d.verifyOtp(u.id, 'phone', code, null)).toMatchObject({ ok: false });
      expect((await d.sendOtp(u.id, 'phone', null, sig)).ok).toBe(false); // already verified
    });

    it('allows three wrong guesses and then locks the code, even against the right one', async () => {
      const { u, d } = await fresh('otp2');
      await d.sendOtp(u.id, 'phone', null, sig);
      const code = await lastCode(u.id);
      const wrong = code === '000000' ? '111111' : '000000';
      expect(await d.verifyOtp(u.id, 'phone', wrong, null)).toEqual({ ok: false, reason: 'wrong', attemptsLeft: 2 });
      expect(await d.verifyOtp(u.id, 'phone', wrong, null)).toEqual({ ok: false, reason: 'wrong', attemptsLeft: 1 });
      expect(await d.verifyOtp(u.id, 'phone', wrong, null)).toEqual({ ok: false, reason: 'wrong', attemptsLeft: 0 });
      expect(await d.verifyOtp(u.id, 'phone', code, null)).toEqual({ ok: false, reason: 'locked' });
    });

    it('rejects an expired code', async () => {
      const { u, d } = await fresh('otp3');
      await d.sendOtp(u.id, 'phone', null, sig);
      const code = await lastCode(u.id);
      await asSystem(`update shield_otp_challenges set expires_at = now() - interval '1 second' where user_id = $1`, [u.id]);
      expect(await d.verifyOtp(u.id, 'phone', code, null)).toEqual({ ok: false, reason: 'expired' });
    });

    it('enforces the resend cooldown', async () => {
      const { u, d } = await fresh('otp4');
      expect((await d.sendOtp(u.id, 'phone', null, sig)).ok).toBe(true);
      expect(await d.sendOtp(u.id, 'phone', null, sig)).toMatchObject({ ok: false, reason: 'cooldown' });
    });

    it('a new code voids the old one', async () => {
      const { u, d } = await fresh('otp5');
      await d.sendOtp(u.id, 'phone', null, sig);
      const first = await lastCode(u.id);
      await asSystem(`update shield_otp_challenges set created_at = now() - interval '2 minutes' where user_id = $1`, [u.id]);
      await d.sendOtp(u.id, 'phone', null, sig);
      const second = await lastCode(u.id);
      if (first !== second) expect(await d.verifyOtp(u.id, 'phone', first, null)).toMatchObject({ ok: false });
      expect((await d.verifyOtp(u.id, 'phone', second, null)).ok).toBe(true);
    });

    it('blocks a disposable email address', async () => {
      const { u, d } = await fresh('otp6');
      await asAuth(`update "user" set email = $2 where id = $1`, [u.id, `${u.id}@mailinator.com`]);
      expect(await d.sendOtp(u.id, 'email', null, sig)).toEqual({ ok: false, reason: 'disposable' });
    });

    it('keeps its counters in Postgres: a per-IP limit holds across separate calls', async () => {
      const { consumeQuota } = await import('@/server/db/queries/rate-limit');
      const key = `${run}-ip`;
      const results: boolean[] = [];
      for (let i = 0; i < 4; i++) results.push(await consumeQuota('shield-test', key, 3, 60_000));
      expect(results).toEqual([true, true, true, false]);
      const row = await asAuth<{ count: number }>(`select count from rate_limit where key like 'shield-test:%' order by last_request desc limit 1`);
      expect(row.rows[0]!.count).toBe(3);
      await asAuth(`delete from rate_limit where key like 'shield-test:%'`);
    });

    it('limits sends per IP across accounts', async () => {
      const d = await import('@/server/domain/shield');
      const ip = `203.0.113.${Math.floor(Math.random() * 250)}-${run}`;
      let limited = false;
      for (let i = 0; i < 22 && !limited; i++) {
        const u = await makeUser(`ipl${i}`, { shield: false });
        await asAuth(`update "user" set phone_number = $2 where id = $1`, [u.id, `+9197${Math.floor(10_000_000 + Math.random() * 89_999_999)}`]);
        limited = (await d.sendOtp(u.id, 'phone', null, { ...sig, ip })).ok === false;
      }
      expect(limited).toBe(true);
    });
  });

  describe('risk screening and the Needs Review path (domain)', () => {
    it('sends a person with no camera to Needs Review and opens a case with the reason', async () => {
      const u = await makeUser('nc', { shield: false });
      await asSystem(`insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, selfie_consent_at) values ($1, 'IN_PROGRESS', now(), now(), now())`, [u.id]);
      const d = await import('@/server/domain/shield');
      expect(await d.reportNoCamera(u.id)).toBe('NEEDS_REVIEW');
      const c = await asSystem<{ source: string; reasons: string[]; status: string }>(`select source, reasons, status from shield_review_cases where user_id = $1`, [u.id]);
      expect(c.rows).toEqual([{ source: 'LIVENESS', reasons: ['NO_CAMERA'], status: 'OPEN' }]);
    });

    it('flags (never bans) when risk signals add up, and stores the reasons', async () => {
      const u = await makeUser('rk', { shield: false });
      const sigDup = 'abcdef0123456789';
      await asSystem(`update shield_profiles set selfie_signature = $2 where user_id = $1`, [a.id, sigDup]);
      await asAuth(`update "user" set email = $2 where id = $1`, [u.id, `${u.id}@mailinator.com`]);
      await asSystem(
        `insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, liveness_passed_at, selfie_signature) values ($1, 'IN_PROGRESS', now(), now(), now(), $2)`,
        [u.id, sigDup],
      );
      const d = await import('@/server/domain/shield');
      const { withSystem } = await import('@/server/db/system');
      const level = await withSystem({ action: 'test.evaluate', targetType: 'user', targetId: u.id }, (tx) => d.evaluate(tx, u.id));
      expect(level).toBe('NEEDS_REVIEW');
      const r = await asSystem<{ flagged: boolean; reasons: { code: string }[] }>(`select flagged, reasons from shield_risk_assessments where user_id = $1`, [u.id]);
      expect(r.rows[0]!.flagged).toBe(true);
      expect(r.rows[0]!.reasons.map((x) => x.code).sort()).toEqual(['DISPOSABLE_EMAIL', 'DUPLICATE_SELFIE']);
      const p = await asSystem<{ id_required: boolean }>(`select id_required from shield_profiles where user_id = $1`, [u.id]);
      expect(p.rows[0]!.id_required).toBe(true); // tiered: a flagged person is asked for an ID
      await asSystem(`update shield_profiles set selfie_signature = null where user_id = $1`, [a.id]);
    });

    it('an ID that confirms under 18 removes the account and keeps only keyed hashes, no date of birth', async () => {
      const u = await makeUser('u18', { shield: false });
      await asAuth(`update "user" set phone_number = '+919811111111' where id = $1`, [u.id]);
      await asSystem(
        `insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, liveness_passed_at, phone_hash, email_hash, id_consent_at) values ($1, 'PASSED', now(), now(), now(), 'ph-${run}', 'em-${run}', now())`,
        [u.id],
      );
      const d = await import('@/server/domain/shield');
      expect(await d.submitId(u.id, 'UNDER_18')).toEqual({ ok: false, reason: 'under_18' });
      expect((await asAuth(`select 1 from "user" where id = $1`, [u.id])).rowCount).toBe(0);
      const k = await asSystem<{ kind: string; phone_hash: string }>(`select kind, phone_hash from shield_flagged_identifiers where phone_hash = $1`, [`ph-${run}`]);
      expect(k.rows).toEqual([{ kind: 'UNDER_18', phone_hash: `ph-${run}` }]);
      await asSystem(`delete from shield_flagged_identifiers where phone_hash = $1`, [`ph-${run}`]);
    });
  });

  describe('Layer 6: reports are anonymous to the reported person; blocks; the audit log', () => {
    it('files a report, opens a case, and never lets the reported person read it', async () => {
      const s = await import('@/server/domain/shield-safety');
      const sess = await asSystem<{ id: string }>(`select id from sessions where participant_a_id = $1 and participant_b_id = $2`, [a.id, b.id]);
      expect(await s.reportUser(a.id, sess.rows[0]!.id, 'HARASSMENT', 'private note')).toEqual({ ok: true });
      await expectPgError(asUser(b.id, `select * from shield_reports`), '42501');
      await expectPgError(asUser(b.id, `select reporter_id from shield_reports`), '42501');
      const c = await asSystem<{ source: string }>(`select source from shield_review_cases where user_id = $1 and source = 'REPORT'`, [b.id]);
      expect(c.rowCount).toBe(1);
      // Someone outside the connection cannot report either person.
      expect(await s.reportUser(stranger.id, sess.rows[0]!.id, 'HARASSMENT', null)).toEqual({ ok: false, reason: 'not-in-connection' });
    });

    it('a reviewer sees the category and note, never who reported; actions need a reason and are logged', async () => {
      const s = await import('@/server/domain/shield-safety');
      const rev = await makeReviewer('rev');
      const queue = await s.moderationQueue(rev.id);
      const row = queue!.rows.find((r) => r.userId === b.id)!;
      expect(row.reasonCodes).toContain('HARASSMENT');
      const detail = await s.caseDetail(rev.id, row.id);
      expect(JSON.stringify(detail)).not.toContain(a.id); // the reporter's id is nowhere in what a reviewer sees
      expect(detail!.reports[0]).toMatchObject({ category: 'HARASSMENT', note: 'private note' });
      expect(await s.actOnCase(rev.id, row.id, 'approve', 'short')).toEqual({ ok: false, reason: 'invalid' });
      expect(await s.actOnCase(b.id, row.id, 'approve', 'a long enough reason')).toEqual({ ok: false, reason: 'forbidden' }); // not a reviewer
      expect(await s.actOnCase(rev.id, row.id, 'request_verification', 'please verify an ID first')).toEqual({ ok: true });
      const lvl = await asSystem<{ level: string; id_required: boolean }>(`select level, id_required from shield_profiles where user_id = $1`, [b.id]);
      expect(lvl.rows[0]).toEqual({ level: 'NEEDS_REVIEW', id_required: true });
      const log = await asSystem<{ actor_id: string; action: string; reason: string }>(`select actor_id, action, reason from shield_audit_log where target_user_id = $1 and action = 'review_request_verification'`, [b.id]);
      expect(log.rows).toEqual([{ actor_id: rev.id, action: 'review_request_verification', reason: 'please verify an ID first' }]);
      expect(await s.actOnCase(rev.id, row.id, 'approve', 'verified by video call')).toEqual({ ok: true });
      // Reading the queue and the case were audited too.
      const reads = await asSystem<{ n: number }>(`select count(*)::int as n from shield_audit_log where actor_id = $1 and action in ('queue_viewed', 'case_viewed')`, [rev.id]);
      expect(reads.rows[0]!.n).toBeGreaterThanOrEqual(2);
      // A reviewer cannot act on their own case.
      const own = await asSystem<{ id: string }>(`insert into shield_review_cases (user_id, source, reasons) values ($1, 'MANUAL', '[]') returning id`, [rev.id]);
      expect(await s.actOnCase(rev.id, own.rows[0]!.id, 'approve', 'approving myself')).toEqual({ ok: false, reason: 'own-case' });
    });

    it('blocking ends the open connection, and neither person can ask the other again', async () => {
      const d = await import('@/server/domain/sessions');
      const s = await import('@/server/domain/shield-safety');
      const x = await makeUser('bx');
      const y = await makeUser('by');
      const inv = await d.createInvite(x.id, null);
      if (!inv.ok) throw new Error('invite');
      await d.acceptInvite(y.id, inv.url.split('/i/')[1]!);
      expect(await s.blockUser(y.id, inv.sessionId)).toEqual({ ok: true });
      const st = await asSystem<{ state: string }>(`select state from sessions where id = $1`, [inv.sessionId]);
      expect(st.rows[0]!.state).toBe('CANCELLED');
      const inv2 = await d.createInvite(x.id, null);
      if (!inv2.ok) throw new Error('invite');
      expect(await d.acceptInvite(y.id, inv2.url.split('/i/')[1]!)).toEqual({ ok: false, reason: 'unavailable' });
    });

    it('a report survives its reporter deleting their account, without a name or note', async () => {
      const { deleteAccount } = await import('@/server/domain/account');
      const x = await makeUser('rx');
      const y = await makeUser('ry');
      await asSystem(`insert into shield_reports (reporter_id, reported_id, category, note_enc, key_version) values ($1, $2, 'SUSPICIOUS', 'enc', 1)`, [x.id, y.id]);
      await deleteAccount(x.id);
      const r = await asSystem<{ reporter_id: string | null; note_enc: string | null }>(`select reporter_id, note_enc from shield_reports where reported_id = $1`, [y.id]);
      expect(r.rows).toEqual([{ reporter_id: null, note_enc: null }]);
    });

    it('when the reported person deletes their account the report stays, and a minimal record flags the same phone/email on re-registration', async () => {
      const { deleteAccount } = await import('@/server/domain/account');
      const x = await makeUser('dx');
      const y = await makeUser('dy');
      await asSystem(`update shield_profiles set phone_hash = $2, email_hash = $3 where user_id = $1`, [y.id, `ph2-${run}`, `em2-${run}`]);
      await asSystem(`insert into shield_reports (reporter_id, reported_id, category, note_enc, key_version) values ($1, $2, 'IMPERSONATION', 'enc', 1)`, [x.id, y.id]);
      await deleteAccount(y.id);
      const r = await asSystem<{ reporter_id: string; reported_id: string | null; note_enc: string | null; category: string }>(`select reporter_id, reported_id, note_enc, category from shield_reports where reporter_id = $1`, [x.id]);
      expect(r.rows).toEqual([{ reporter_id: x.id, reported_id: null, note_enc: null, category: 'IMPERSONATION' }]);
      const k = await asSystem<{ category: string; phone_hash: string; email_hash: string; days: number }>(
        `select category, phone_hash, email_hash, round(extract(epoch from (expires_at - created_at)) / 86400)::int as days from shield_flagged_identifiers where phone_hash = $1`,
        [`ph2-${run}`],
      );
      expect(k.rows).toEqual([{ category: 'IMPERSONATION', phone_hash: `ph2-${run}`, email_hash: `em2-${run}`, days: 365 }]);
      // A new account that verifies the same phone is flagged for review by the risk rules, not banned.
      const z = await makeUser('dz', { shield: false });
      await asSystem(
        `insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, liveness_passed_at, phone_hash) values ($1, 'IN_PROGRESS', now(), now(), now(), $2)`,
        [z.id, `ph2-${run}`],
      );
      const d = await import('@/server/domain/shield');
      const { withSystem } = await import('@/server/db/system');
      expect(await withSystem({ action: 'test.evaluate', targetType: 'user', targetId: z.id }, (tx) => d.evaluate(tx, z.id))).toBe('NEEDS_REVIEW');
      const why = await asSystem<{ reasons: { code: string }[] }>(`select reasons from shield_risk_assessments where user_id = $1`, [z.id]);
      expect(why.rows[0]!.reasons.map((q) => q.code)).toEqual(['FLAGGED_IDENTIFIER']);
    });

    it('the retention job drops spent codes and expired records, and nothing newer', async () => {
      const s = await import('@/server/domain/shield-safety');
      const u = await makeUser('ret', { shield: false });
      await asSystem(`insert into shield_otp_challenges (user_id, channel, target_hash, code_hash, max_attempts, expires_at, created_at) values ($1, 'phone', 't', 'c', 3, now(), now() - interval '2 days')`, [u.id]);
      await asSystem(`insert into shield_otp_challenges (user_id, channel, target_hash, code_hash, max_attempts, expires_at) values ($1, 'phone', 't', 'c', 3, now() + interval '5 minutes')`, [u.id]);
      await asSystem(`insert into shield_flagged_identifiers (kind, category, phone_hash, expires_at) values ('REPORTED', $1, 'old', now() - interval '1 day')`, [`HARASSMENT-${run}`]);
      const out = await s.purgeShieldData(new Date());
      expect(out.otp).toBeGreaterThanOrEqual(1);
      expect(out.flagged).toBeGreaterThanOrEqual(1);
      expect((await asSystem(`select 1 from shield_otp_challenges where user_id = $1`, [u.id])).rowCount).toBe(1);
    });
  });

  describe('Layer 5 stays off unless switched on', () => {
    it('refuses a video-hello request while the flag is off, and works when it is on', async () => {
      const s = await import('@/server/domain/shield-safety');
      const sess = await asSystem<{ id: string }>(`select id from sessions where participant_a_id = $1 and participant_b_id = $2`, [a.id, b.id]);
      await asSystem(`update shield_profiles set level = 'PASSED', id_required = false, reviewer_approved_at = now() where user_id = $1`, [b.id]);
      expect(await s.requestIntro(a.id, sess.rows[0]!.id)).toEqual({ ok: false, reason: 'disabled' });
      vi.stubEnv('SHIELD_VIDEO_INTRO', 'on');
      const r = await s.requestIntro(a.id, sess.rows[0]!.id);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(await s.answerIntroRequest(b.id, r.introId, false)).toEqual({ ok: true, accepted: false });
        expect((await s.introView(a.id, sess.rows[0]!.id)).latest).toMatchObject({ status: 'DECLINED', mine: true });
        // One refusal says nothing; the reminder needs the policy's threshold.
        expect((await s.introView(a.id, sess.rows[0]!.id)).showSafetyReminder).toBe(false);
      }
      vi.unstubAllEnvs();
    });
  });

  describe('the dev seed can never run in production', () => {
    it('refuses on a Vercel deployment and on a production build outside end-to-end mode', async () => {
      const d = await import('@/server/domain/shield');
      vi.stubEnv('VERCEL_ENV', 'production');
      await expect(d.devSeedPassed(a.id)).rejects.toThrow(/never runs on a deployment/);
      vi.unstubAllEnvs();
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('E2E_TESTING', '');
      await expect(d.devSeedPassed(a.id)).rejects.toThrow(/dev and end-to-end only/);
      vi.unstubAllEnvs();
    });
  });
});
