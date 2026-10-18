import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { authDb } from '../client';
import { rateLimit } from '../schema';

/**
 * Fixed-window counter in Better Auth's own rate_limit table (architecture: "Abuse limits": 5 OTP sends
 * per email per hour). Keys hold a SHA-256 of the identifier, never the address itself. Returns false
 * when the window is exhausted.
 */
export async function consumeQuota(scope: string, identifier: string, max: number, windowMs: number): Promise<boolean> {
  const key = `${scope}:${createHash('sha256').update(identifier.trim().toLowerCase()).digest('hex')}`;
  const now = Date.now();
  return authDb().transaction(async (tx) => {
    // Serialise concurrent sends for the same key.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`);
    const [row] = await tx.select().from(rateLimit).where(eq(rateLimit.key, key)).limit(1);
    if (!row || now - row.lastRequest > windowMs) {
      if (row) await tx.update(rateLimit).set({ count: 1, lastRequest: now }).where(eq(rateLimit.key, key));
      else await tx.insert(rateLimit).values({ id: randomUUID(), key, count: 1, lastRequest: now });
      return true;
    }
    if (row.count >= max) return false;
    await tx.update(rateLimit).set({ count: row.count + 1 }).where(eq(rateLimit.key, key));
    return true;
  });
}
