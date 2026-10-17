// `pnpm db:migrate`: apply Drizzle migrations (schema + 0001_security) as the owner, then enable the
// role logins from this environment's connection strings.
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { setRoleLogins, webRoot, withOwner } from './shared';

await withOwner(async (c) => {
  await migrate(drizzle(c), { migrationsFolder: path.join(webRoot, 'server/db/migrations') });
  console.log('migrations applied');
  await setRoleLogins(c);
});
