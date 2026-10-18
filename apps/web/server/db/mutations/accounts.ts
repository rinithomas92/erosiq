import 'server-only';
import { eq } from 'drizzle-orm';
import type { Tx } from '../client';
import { user } from '../schema';

/**
 * Deletes a sign-in account and everything that cascades from it. Must run inside withSystem with the
 * deletion routine flag (immutable rows refuse deletion otherwise). Domain-only (ESLint layer rule 2).
 */
export async function deleteUserCascade(tx: Tx, userId: string): Promise<void> {
  await tx.delete(user).where(eq(user.id, userId));
}
