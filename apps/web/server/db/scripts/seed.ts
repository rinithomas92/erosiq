// `pnpm db:seed`: load the generated questionnaire seed and the scoring versions (idempotent; never edits
// existing items or configs).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { webRoot, withOwner } from './shared';

const seedFile = path.join(webRoot, '../../packages/content/generated/seed-questionnaire-2.1.sql');
const scoringDir = path.join(webRoot, '../../packages/content/scoring');
/** The live version; the others are kept retired so results stamped with them still reproduce. */
const LIVE = '4.1.0';

await withOwner(async (c) => {
  await c.query(readFileSync(seedFile, 'utf8'));
  const { rows } = await c.query<{ n: string }>(`select count(*)::text as n from items where questionnaire_version_id = '2.1'`);
  console.log(`questionnaire 2.1 seeded: ${rows[0]?.n} items`);

  // TODO(technical architecture §Configuration and versions; Milestone 7): admin approval decides the live
  // version. Until then the seed marks LIVE live and the rest retired.
  for (const f of readdirSync(scoringDir).filter((x) => /^v\d+\.\d+\.\d+\.json$/.test(x))) {
    const raw = readFileSync(path.join(scoringDir, f), 'utf8');
    const cfg = JSON.parse(raw) as { version: string };
    const sha = createHash('sha256').update(raw).digest('hex');
    const status = cfg.version === LIVE ? 'live' : 'retired';
    const existing = await c.query<{ sha: string }>('select config_sha256 as sha from scoring_versions where id = $1', [cfg.version]);
    if (existing.rows[0] && existing.rows[0].sha !== sha) throw new Error(`scoring ${cfg.version} changed after it was seeded; publish a new version instead`);
    if (!existing.rows[0]) {
      if (status === 'live') await c.query(`update scoring_versions set status = 'retired' where status = 'live'`);
      await c.query('insert into scoring_versions (id, config, config_sha256, status) values ($1, $2, $3, $4)', [cfg.version, raw, sha, status]);
    }
    console.log(`scoring ${cfg.version}: ${existing.rows[0] ? 'present' : status}`);
  }
});
