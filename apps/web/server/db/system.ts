import 'server-only';
import { sql } from 'drizzle-orm';
import { auditLog } from './schema';
import { systemDbInternal, type Tx } from './client';

/**
 * Cross-user work as `erosiq_system` (architecture: "Cross-user work ... runs through a separate
 * erosiq_system role, used only by server/domain functions, and every use is audit-logged").
 * ESLint restricts this module to server/domain (layer rule 2).
 */
export async function withSystem<T>(
  audit: { action: string; actorId?: string | null; targetType?: string; targetId?: string },
  fn: (tx: Tx) => Promise<T>,
  opts: { deletionRoutine?: boolean } = {},
): Promise<T> {
  return systemDbInternal().transaction(async (tx) => {
    if (opts.deletionRoutine) await tx.execute(sql`select set_config('erosiq.deletion_routine', 'on', true)`);
    await tx.insert(auditLog).values({
      action: audit.action,
      actorId: audit.actorId ?? null,
      targetType: audit.targetType ?? null,
      targetId: audit.targetId ?? null,
    });
    return fn(tx);
  });
}
