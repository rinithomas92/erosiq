// `pnpm db:reset`: LOCAL ONLY. Drops every table and re-runs migrations and the seed.
import { execFileSync } from 'node:child_process';
import { requireEnv, webRoot, withOwner } from './shared';

const host = new URL(requireEnv('DATABASE_URL_OWNER')).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
  throw new Error(`db:reset refuses to run against ${host}; it is for the local Docker database only.`);
}

await withOwner(async (c) => {
  await c.query('DROP SCHEMA IF EXISTS drizzle CASCADE');
  await c.query('DROP SCHEMA public CASCADE');
  await c.query('CREATE SCHEMA public');
  console.log('local database emptied');
});

for (const script of ['migrate.ts', 'seed.ts']) {
  execFileSync(process.execPath, ['--import', 'tsx', `server/db/scripts/${script}`], { cwd: webRoot, stdio: 'inherit' });
}
