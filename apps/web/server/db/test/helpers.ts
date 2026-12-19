// Integration-test helpers: talk to the migrated database as each real role.
import { config } from 'dotenv';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

config({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });

export const hasDb = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL_SYSTEM && process.env.DATABASE_URL_AUTH);

const pools: Record<string, Pool> = {};
function pool(env: 'DATABASE_URL' | 'DATABASE_URL_SYSTEM' | 'DATABASE_URL_AUTH' | 'DATABASE_URL_OWNER') {
  return (pools[env] ??= new Pool({ connectionString: process.env[env], max: 4 }));
}

export async function closePools() {
  await Promise.all(Object.values(pools).map((p) => p.end()));
}

async function inTx<T>(p: Pool, setup: (c: PoolClient) => Promise<void>, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await p.connect();
  try {
    await c.query('BEGIN');
    await setup(c);
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

/** Query as erosiq_app with RLS identity `uid` (null = no identity). */
export function asUser<R extends QueryResultRow = QueryResultRow>(uid: string | null, text: string, params: unknown[] = []) {
  return inTx(
    pool('DATABASE_URL'),
    async (c) => {
      if (uid) await c.query(`select set_config('erosiq.user_id', $1, true)`, [uid]);
    },
    (c) => c.query<R>(text, params),
  );
}

/** Query as erosiq_system, optionally inside the account-deletion routine. */
export function asSystem<R extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = [], deletion = false) {
  return inTx(
    pool('DATABASE_URL_SYSTEM'),
    async (c) => {
      if (deletion) await c.query(`select set_config('erosiq.deletion_routine', 'on', true)`);
    },
    (c) => c.query<R>(text, params),
  );
}

export function asAuth<R extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return inTx(pool('DATABASE_URL_AUTH'), async () => {}, (c) => c.query<R>(text, params));
}

/** Expect a Postgres error with this SQLSTATE (42501 = insufficient privilege / RLS; EQxxx = ours). */
export async function expectPgError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    const got = (e as { code?: string }).code;
    if (got !== code) throw new Error(`expected SQLSTATE ${code}, got ${got}: ${(e as Error).message}`);
    return;
  }
  throw new Error(`expected SQLSTATE ${code}, but the statement succeeded`);
}

export const run = `t${randomUUID().slice(0, 8)}`;
let erosSeq = 0;
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function erosId() {
  let n = Math.floor(Math.random() * 32 ** 4) * 32 + (erosSeq++ % 32);
  let s = '';
  for (let i = 0; i < 5; i++) {
    s = CROCKFORD[n % 32] + s;
    n = Math.floor(n / 32);
  }
  return `ER-${s}`;
}

/**
 * A signed-up adult with a profile and an assessment with one in-progress version. ErosShield is the gate in front of the
 * assessment, so by default the person is already Passed (as the dev seed does). Pass { shield: false } to start unverified.
 */
export async function makeUser(name: string, opts: { shield?: boolean } = {}) {
  const id = `${run}-${name}`;
  await asAuth(`insert into "user" (id, name, email) values ($1, $2, $3)`, [id, name, `${id}@test.erosiq.local`]);
  await asUser(id, `insert into profiles (user_id, first_name, date_of_birth, orientation, eros_id) values ($1, $2, '1995-04-01', 'private-detail', $3)`, [
    id,
    name,
    erosId(),
  ]);
  if (opts.shield !== false) {
    await asSystem(
      `insert into shield_profiles (user_id, level, phone_verified_at, email_verified_at, liveness_passed_at, liveness_method, passed_at) values ($1, 'PASSED', now(), now(), now(), 'db_test_seed', now())`,
      [id],
    );
  }
  const a = await asUser<{ id: string }>(id, `insert into assessments (user_id, status) values ($1, 'IN_PROGRESS') returning id`, [id]);
  const v = await asUser<{ id: string }>(
    id,
    `insert into assessment_versions (assessment_id, user_id, version_no, questionnaire_version_id) values ($1, $2, 1, '2.1') returning id`,
    [a.rows[0]!.id, id],
  );
  return { id, assessmentId: a.rows[0]!.id, versionId: v.rows[0]!.id };
}

export async function cleanup() {
  await asSystem(`delete from "user" where id like $1`, [`${run}-%`], true);
  await asSystem(`delete from scoring_versions where id like $1 and status = 'draft'`, [`%${run}`]);
  // Approved test versions can never be deleted through the app roles (EQ001), so they would pile up on /admin.
  // The owner skips triggers for this one transaction to remove only this run's rows.
  if (process.env.DATABASE_URL_OWNER) {
    await inTx(
      pool('DATABASE_URL_OWNER'),
      async (c) => {
        await c.query("set local session_replication_role = 'replica'");
      },
      (c) => c.query(`delete from scoring_versions where id like $1`, [`%-${run}`]),
    );
  }
}
