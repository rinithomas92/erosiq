// `pnpm db:seed`: load the generated questionnaire seed (idempotent; never edits existing items).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { webRoot, withOwner } from './shared';

const seedFile = path.join(webRoot, '../../packages/content/generated/seed-questionnaire-2.1.sql');

await withOwner(async (c) => {
  await c.query(readFileSync(seedFile, 'utf8'));
  const { rows } = await c.query<{ n: string }>(`select count(*)::text as n from items where questionnaire_version_id = '2.1'`);
  console.log(`questionnaire 2.1 seeded: ${rows[0]?.n} items`);
});
