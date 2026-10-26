import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { authDb } from '../client';
import { account, user } from '../schema';

/** Whether a sign-in identifier belongs to an account, and whether that account has a password. */
export async function accountByIdentifier(kind: 'email' | 'phone', value: string): Promise<{ exists: boolean; hasPassword: boolean }> {
  const db = authDb();
  const where = kind === 'email' ? eq(sql`lower(${user.email})`, value.trim().toLowerCase()) : eq(user.phoneNumber, value);
  const [u] = await db.select({ id: user.id }).from(user).where(where).limit(1);
  if (!u) return { exists: false, hasPassword: false };
  const [a] = await db
    .select({ id: account.id })
    .from(account)
    .where(and(eq(account.userId, u.id), eq(account.providerId, 'credential')))
    .limit(1);
  return { exists: true, hasPassword: Boolean(a) };
}
