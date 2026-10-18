import 'server-only';
import { sql } from 'drizzle-orm';
import { withUser } from '../client';

/** Liveness and database check for uptime monitoring; touches no user data. */
export async function databaseOk(): Promise<boolean> {
  try {
    await withUser('health-check', (tx) => tx.execute(sql`select 1`));
    return true;
  } catch {
    return false;
  }
}
