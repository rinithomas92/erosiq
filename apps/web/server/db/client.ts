import 'server-only';
import { attachDatabasePool } from '@vercel/functions';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { z } from 'zod';
import * as schema from './schema';
import { dbEnv } from './env';

// One pooled `pg` connection per database role (architecture: "Database access" — Drizzle + pg Pool +
// attachDatabasePool so Fluid compute closes idle clients cleanly). Pools are created lazily.
export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

const pools = new Map<string, Pool>();
function pool(url: string): Pool {
  let p = pools.get(url);
  if (!p) {
    p = new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 10_000 });
    attachDatabasePool(p);
    pools.set(url, p);
  }
  return p;
}

const appDb = () => drizzle(pool(dbEnv().DATABASE_URL), { schema });

/** Better Auth's Drizzle instance: the auth role, auth tables only. */
export const authDb = () => drizzle(pool(dbEnv().DATABASE_URL_AUTH), { schema });

/** Internal: the system-role instance. Only `./system` may use it (ESLint layer rule 2). */
export const systemDbInternal = () => drizzle(pool(dbEnv().DATABASE_URL_SYSTEM), { schema });

const userId = z.string().min(1).max(128);

/**
 * Runs `fn` in a transaction as `erosiq_app` with the caller's identity set for RLS
 * (`set_config('erosiq.user_id', $1, true)` — transaction-local, so pooled connections never leak it).
 */
export async function withUser<T>(id: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const uid = userId.parse(id);
  return appDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('erosiq.user_id', ${uid}, true)`);
    return fn(tx);
  });
}
