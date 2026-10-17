// Shared helpers for the DB scripts (run with tsx, outside Next.js).
import { config } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

export const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
config({ path: path.join(webRoot, '.env'), quiet: true });

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. Copy apps/web/.env.example to apps/web/.env.`);
  return v;
}

export async function withOwner<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: requireEnv('DATABASE_URL_OWNER') });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

/** Role logins come from the environment's connection strings; passwords never live in migrations. */
export const ROLE_URLS = [
  ['erosiq_app', 'DATABASE_URL'],
  ['erosiq_system', 'DATABASE_URL_SYSTEM'],
  ['erosiq_auth', 'DATABASE_URL_AUTH'],
] as const;

export async function setRoleLogins(c: Client) {
  for (const [role, envName] of ROLE_URLS) {
    const raw = process.env[envName];
    if (!raw) {
      console.warn(`skip ${role}: ${envName} not set`);
      continue;
    }
    const u = new URL(raw);
    if (decodeURIComponent(u.username) !== role) {
      throw new Error(`${envName} must connect as ${role}, not ${u.username}`);
    }
    const { rows } = await c.query<{ stmt: string }>(
      `select format('ALTER ROLE %I WITH LOGIN PASSWORD %L', $1::text, $2::text) as stmt`,
      [role, decodeURIComponent(u.password)],
    );
    await c.query(rows[0]!.stmt);
    console.log(`role ${role}: login enabled`);
  }
}
