import { z } from 'zod';

// Database connection strings, one per role (technical architecture - mvp.md: "Row-level security").
// The runtime never receives the owner URL; it is for migrations only.
const pgUrl = z.url({ protocol: /^postgres(ql)?$/ });

const schema = z.object({
  /** erosiq_app — every user request. RLS applies. */
  DATABASE_URL: pgUrl,
  /** erosiq_system — server/domain only (gate, webhooks, cron, deletion). Audit-logged. */
  DATABASE_URL_SYSTEM: pgUrl,
  /** erosiq_auth — Better Auth's tables only. */
  DATABASE_URL_AUTH: pgUrl,
});

export type DbEnv = z.infer<typeof schema>;

let cached: DbEnv | undefined;
export function dbEnv(): DbEnv {
  cached ??= schema.parse(process.env);
  return cached;
}

/** Migration-time only (scripts, CI). */
export function ownerUrl(): string {
  return pgUrl.parse(process.env.DATABASE_URL_OWNER);
}
