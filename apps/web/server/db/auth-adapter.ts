import 'server-only';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { authDb } from './client';
import { account, rateLimit, session, user, verification } from './schema';

/** Better Auth's database adapter on the `erosiq_auth` role, which can touch only its five tables (D-011). */
export function authAdapter() {
  return drizzleAdapter(authDb(), { provider: 'pg', schema: { user, session, account, verification, rateLimit } });
}
